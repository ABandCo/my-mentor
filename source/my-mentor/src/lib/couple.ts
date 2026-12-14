// Couple Space data access. Sharing is enforced by the database (RLS + RPCs, see migration 0003), not by this file:
//  - two consents are required to link (one creates an invite code, the other enters it),
//  - you can only create/edit/delete your OWN shared items; your partner can only read them,
//  - either person can end the link at any time and all shared items become invisible to both immediately.
// Nothing in the personal journal or mentor chats is ever sent here; only what you explicitly post.
//
// Offline and not-yet-linked use (useCoupleSpace):
//  - before linking, what you write is kept on this phone only (journal_entries rows `cpl:*`, mode 'local') and you
//    choose later whether to send it to your partner;
//  - when linked but offline, what you write waits on this phone (mode 'queue') and uploads on the next refresh;
//  - the last shared items are cached on this device (not synced anywhere) so the screen still reads offline. The cache
//    is cleared as soon as the app sees that the link has ended.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { liveRows } from './collections';
import type { CoupleItem, CoupleKind } from './couple-logic';
import { isLocalRow, LOCAL_ME, type LocalRow, localRowId, mergeItems, ownId } from './couple-love';
import { uid, useStore } from './store';
import { supabase } from './supabase';

export type { CoupleItem, CoupleKind };
export type CoupleInfo = { id: string; status: 'pending' | 'active' | 'ended'; inviteCode: string; isInviter: boolean; partnerId: string | null };

const isNetwork = (m: string) => /fetch|network|timeout|timed out|offline|abort/i.test(m);
const friendly = (m: string) =>
  /invalid or used code/i.test(m) ? 'That code is not valid or was already used. Ask your partner for a fresh one.'
  : /already linked|already.*invited/i.test(m) ? 'You are already linked or have an open invite.'
  : isNetwork(m) ? 'No internet right now. You can still write: it will be sent when you are back online.'
  : m;

type Snap = { me: string; couple: CoupleInfo | null; partner: string; items: CoupleItem[] };
const CACHE_KEY = 'mm.couple.cache.v1';
let mem: Snap | null = null;
const saveCache = (s: Snap | null) => {
  mem = s;
  (s && s.couple?.status === 'active' ? AsyncStorage.setItem(CACHE_KEY, JSON.stringify(s)) : AsyncStorage.removeItem(CACHE_KEY)).catch(() => {});
};

export function useCouple() {
  const { session } = useStore();
  const me = session?.user.id;
  const cached = mem && mem.me === me ? mem : null;
  const [loading, setLoading] = useState(!!supabase && !!me && !cached);
  const [couple, setCouple] = useState<CoupleInfo | null>(cached?.couple ?? null);
  const [partner, setPartner] = useState<string>(cached?.partner ?? '');
  const [items, setItems] = useState<CoupleItem[]>(cached?.items ?? []);
  const [error, setError] = useState<string>();
  const [offline, setOffline] = useState(false);
  const busy = useRef(false);

  // Offline start: read the device cache once (only for the same account).
  useEffect(() => {
    if (!me || mem) return;
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (!raw || mem) return;
        const s = JSON.parse(raw) as Snap;
        if (s.me !== me) return;
        mem = s;
        setCouple((c) => c ?? s.couple);
        setPartner((p) => p || s.partner);
        setItems((i) => (i.length ? i : s.items));
      })
      .catch(() => {});
  }, [me]);

  const refresh = useCallback(async () => {
    if (!supabase || !me || busy.current) return setLoading(false);
    busy.current = true;
    try {
      const { data: c, error: e1 } = await supabase.from('couples').select('id,status,invite_code,user_a,user_b').in('status', ['pending', 'active']).maybeSingle();
      if (e1) throw e1;
      if (!c) {
        setCouple(null);
        setItems([]);
        setPartner('');
        saveCache(null);
      } else {
        const info: CoupleInfo = { id: c.id, status: c.status, inviteCode: c.invite_code, isInviter: c.user_a === me, partnerId: (c.user_a === me ? c.user_b : c.user_a) ?? null };
        setCouple(info);
        if (c.status === 'active') {
          const [it, nm] = await Promise.all([
            supabase.from('couple_items').select('id,author,kind,data,created_at,updated_at').eq('couple_id', c.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
            supabase.rpc('couple_partner_name'),
          ]);
          if (it.error) throw it.error;
          const list: CoupleItem[] = (it.data ?? []).map((r) => ({ id: r.id, author: r.author, kind: r.kind, data: (r.data ?? {}) as Record<string, unknown>, createdAt: r.created_at, updatedAt: r.updated_at }));
          const name = typeof nm.data === 'string' && nm.data ? nm.data : 'your partner';
          setItems(list);
          setPartner(name);
          saveCache({ me, couple: info, partner: name, items: list });
        } else {
          setItems([]);
          saveCache(null);
        }
      }
      setError(undefined);
      setOffline(false);
    } catch (e) {
      const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
      setOffline(isNetwork(m));
      setError(friendly(m));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [me]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    try {
      const r = await fn();
      if (r.error) {
        setError(friendly(r.error.message));
        return false;
      }
      setError(undefined);
      await refresh();
      return true;
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : 'Something went wrong'));
      return false;
    }
  };

  /** Post one item. 'offline' means it could not reach the server (the caller may keep it on the phone). */
  const postItem = async (kind: CoupleKind, data: Record<string, unknown>, id = uid()): Promise<'ok' | 'offline' | 'error'> => {
    if (!supabase || !couple || couple.status !== 'active' || !me) return 'error';
    const at = new Date().toISOString();
    try {
      const r = await supabase.from('couple_items').upsert({ couple_id: couple.id, id, kind, data, updated_at: at }, { onConflict: 'couple_id,id' });
      if (r.error) {
        if (isNetwork(r.error.message)) {
          setOffline(true);
          return 'offline';
        }
        setError(friendly(r.error.message));
        return 'error';
      }
      setError(undefined);
      setOffline(false);
      // Show it at once; the next refresh brings the server's copy.
      setItems((list) => {
        const prev = list.find((i) => i.id === id);
        const next: CoupleItem = { id, author: me, kind, data, createdAt: prev?.createdAt ?? at, updatedAt: at };
        return [next, ...list.filter((i) => i.id !== id)];
      });
      return 'ok';
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (isNetwork(m)) {
        setOffline(true);
        return 'offline';
      }
      setError(friendly(m));
      return 'error';
    }
  };

  const removeItem = async (id: string) => {
    if (!supabase || !couple) return false;
    try {
      const r = await supabase.from('couple_items').delete().eq('couple_id', couple.id).eq('id', id);
      if (r.error) {
        setError(friendly(r.error.message));
        return false;
      }
      setItems((list) => list.filter((i) => i.id !== id));
      setError(undefined);
      return true;
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : 'Something went wrong'));
      return false;
    }
  };

  return {
    me,
    loading,
    couple,
    partner,
    items,
    error,
    offline,
    refresh,
    createInvite: () => run(() => supabase!.rpc('couple_create_invite')),
    accept: (code: string) => run(() => supabase!.rpc('couple_accept', { p_code: code })),
    end: () => run(() => supabase!.rpc('couple_end')),
    post: async (kind: CoupleKind, data: Record<string, unknown>, id = uid()) => (await postItem(kind, data, id)) === 'ok',
    postItem,
    remove: removeItem,
  };
}

/** Per-person Couple Space preferences, kept in the person's own journal (never shared). */
export type CouplePrefs = { notesSeenAt?: string; revealSeen?: string; homeCard: boolean };
const PREFS_ID = 'couple:prefs';

/**
 * Couple Space for the screens: shared items merged with this phone's unsent ones, and a `send` that always works
 * (shares when linked and online, waits on the phone when offline, keeps a private preview when not linked).
 */
export function useCoupleSpace() {
  const c = useCouple();
  const { state, dispatch } = useStore();
  const me = c.me ?? LOCAL_ME;
  const linked = c.couple?.status === 'active';
  const journal = state.collections.journal_entries;
  const local = useMemo(
    () => liveRows(state.collections, 'journal_entries').filter((r) => isLocalRow(r)) as unknown as LocalRow[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [journal],
  );
  const items = useMemo(() => mergeItems(linked ? c.items : [], local, me), [linked, c.items, local, me]);
  const prefRow = journal?.[PREFS_ID];
  const live = prefRow && !prefRow.deletedAt ? prefRow : undefined;
  const prefs: CouplePrefs = {
    notesSeenAt: typeof live?.notesSeenAt === 'string' ? live.notesSeenAt : undefined,
    revealSeen: typeof live?.revealSeen === 'string' ? live.revealSeen : undefined,
    homeCard: live?.homeCard !== false,
  };
  const setPrefs = (p: Partial<CouplePrefs>) => dispatch({ type: 'col/put', table: 'journal_entries', row: { id: PREFS_ID, kind: 'couple_prefs', ...p } });

  const keep = (cid: string, kind: CoupleKind, data: Record<string, unknown>, mode: 'local' | 'queue') =>
    dispatch({ type: 'col/put', table: 'journal_entries', row: { id: localRowId(cid), kind: 'couple_local', cid, ckind: kind, cdata: data, mode } });
  const drop = (cid: string) => dispatch({ type: 'col/del', table: 'journal_entries', id: localRowId(cid) });

  /** Share (or keep on the phone). Returns where it went so the screen can say so honestly. */
  const send = async (kind: CoupleKind, data: Record<string, unknown>, id = uid()): Promise<'shared' | 'queued' | 'local' | 'error'> => {
    if (!linked) {
      keep(id, kind, data, 'local');
      return 'local';
    }
    const r = await c.postItem(kind, data, id);
    if (r === 'ok') {
      local.filter((l) => ownId(l.cid, me) === id).forEach((l) => drop(l.cid));
      return 'shared';
    }
    if (r === 'offline') {
      keep(id, kind, data, 'queue');
      return 'queued';
    }
    return 'error';
  };
  const remove = async (id: string) => {
    const mine = local.filter((l) => ownId(l.cid, me) === id);
    if (mine.length) {
      mine.forEach((l) => drop(l.cid));
      return true;
    }
    return linked ? c.remove(id) : false;
  };

  // Upload what waited offline, once the link answers again.
  const flushing = useRef(false);
  const queued = local.filter((l) => l.mode === 'queue');
  useEffect(() => {
    if (!linked || c.offline || c.loading || !queued.length || flushing.current) return;
    flushing.current = true;
    (async () => {
      for (const q of [...queued].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
        const r = await c.postItem(q.ckind as CoupleKind, q.cdata, ownId(q.cid, me));
        if (r === 'ok') drop(q.cid);
        else break;
      }
      flushing.current = false;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, c.offline, c.loading, queued.length]);

  const savedBeforeLink = local.filter((l) => l.mode === 'local');
  /** After linking: send what was written before, only when the person taps to do so. */
  const shareSaved = async () => {
    let n = 0;
    for (const l of [...savedBeforeLink].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
      const r = await c.postItem(l.ckind as CoupleKind, l.cdata, ownId(l.cid, me));
      if (r !== 'ok') break;
      drop(l.cid);
      n++;
    }
    return n;
  };

  return {
    c,
    me,
    linked,
    signedIn: !!c.me,
    items,
    partner: linked ? c.partner : 'your partner',
    partnerId: linked ? (c.couple?.partnerId ?? null) : null,
    prefs,
    setPrefs,
    send,
    remove,
    savedBeforeLink,
    shareSaved,
    queuedCount: queued.length,
  };
}
export type CoupleSpace = ReturnType<typeof useCoupleSpace>;

export { agreements, mine, theirs } from './couple-logic';
