package expo.modules.mmnative

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import java.util.Calendar
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong

/** Foreground minutes per app from Android's own usage records. Needs "Usage access", which the person turns on in Settings. */
internal object MmUsage {
  // Event type numbers (fixed by Android; literals so no newer-API constant is referenced on older phones).
  private const val RESUMED = 1 // MOVE_TO_FOREGROUND / ACTIVITY_RESUMED
  private const val PAUSED = 2 // MOVE_TO_BACKGROUND / ACTIVITY_PAUSED
  private const val SCREEN_NON_INTERACTIVE = 16 // API 28+
  private const val ACTIVITY_STOPPED = 23 // API 29+
  private const val DEVICE_SHUTDOWN = 26 // API 29+

  /** Look this far before the window so an app already open at its start is counted from the start. */
  private const val LOOKBACK_MS = 3L * 60 * 60 * 1000
  /** A session with no closing event is never counted for more than this (guards against a missing event). */
  private const val MAX_OPEN_MS = 3L * 60 * 60 * 1000

  fun hasAccess(ctx: Context): Boolean {
    val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      } else {
        @Suppress("DEPRECATION")
        ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      }
    } catch (e: Exception) {
      return false
    }
    return if (mode == AppOpsManager.MODE_DEFAULT) {
      ctx.checkCallingOrSelfPermission("android.permission.PACKAGE_USAGE_STATS") == PackageManager.PERMISSION_GRANTED
    } else {
      mode == AppOpsManager.MODE_ALLOWED
    }
  }

  fun startOfToday(): Long {
    val c = Calendar.getInstance()
    c.set(Calendar.HOUR_OF_DAY, 0)
    c.set(Calendar.MINUTE, 0)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }

  /** Whole minutes in the foreground per package between startMs and endMs (clipped to now). Every asked package is in the map. */
  fun minutes(ctx: Context, packages: Collection<String>, startMs: Long, endMs: Long): Map<String, Long> {
    val totalMs = HashMap<String, Long>()
    for (p in packages) totalMs[p] = 0L
    val out = HashMap<String, Long>()
    for (p in packages) out[p] = 0L
    if (packages.isEmpty() || endMs <= startMs || !hasAccess(ctx)) return out
    val usm = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return out
    val end = min(endMs, System.currentTimeMillis())
    if (end <= startMs) return out
    val wanted = HashSet(packages)

    fun add(pkg: String, from: Long, to: Long) {
      val a = max(from, startMs)
      val b = min(to, end)
      if (b > a) totalMs[pkg] = (totalMs[pkg] ?: 0L) + (b - a)
    }

    val openClasses = HashMap<String, HashSet<String>>()
    val openSince = HashMap<String, Long>()
    var anyEvent = false
    try {
      val events = usm.queryEvents(startMs - LOOKBACK_MS, end)
      if (events != null) {
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
          if (!events.getNextEvent(e)) break
          anyEvent = true
          val type = e.eventType
          val ts = e.timeStamp
          if (type == SCREEN_NON_INTERACTIVE || type == DEVICE_SHUTDOWN) {
            for ((pkg, since) in openSince) add(pkg, since, ts)
            openSince.clear()
            openClasses.clear()
            continue
          }
          val pkg = e.packageName ?: continue
          if (pkg !in wanted) continue
          val cls = e.className ?: ""
          when (type) {
            RESUMED -> {
              openClasses.getOrPut(pkg) { HashSet() }.add(cls)
              if (!openSince.containsKey(pkg)) openSince[pkg] = ts
            }
            PAUSED, ACTIVITY_STOPPED -> {
              val set = openClasses[pkg]
              set?.remove(cls)
              if (set == null || set.isEmpty()) {
                openClasses.remove(pkg)
                val since = openSince.remove(pkg)
                if (since != null) add(pkg, since, ts)
              }
            }
          }
        }
      }
      for ((pkg, since) in openSince) add(pkg, since, min(end, since + MAX_OPEN_MS))
    } catch (t: Throwable) {
      anyEvent = false
      for (p in packages) totalMs[p] = 0L
    }

    if (!anyEvent) {
      // Older days whose detailed events Android has already dropped: use its daily totals instead (less exact).
      try {
        val agg = usm.queryAndAggregateUsageStats(startMs, end)
        for (p in packages) totalMs[p] = agg[p]?.totalTimeInForeground ?: 0L
      } catch (t: Throwable) {
        // leave zeros
      }
    }
    for ((p, ms) in totalMs) out[p] = (ms / 60000.0).roundToLong()
    return out
  }
}
