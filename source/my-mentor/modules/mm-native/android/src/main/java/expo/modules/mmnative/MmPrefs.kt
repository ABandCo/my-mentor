package expo.modules.mmnative

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** Settings for the pause screen. Written from JS (setPauseConfig), read by the accessibility service and PauseActivity. */
internal data class PauseConfig(
  val enabled: Boolean,
  val packages: List<String>,
  val seconds: Int,
  val graceMin: Int,
  val hourlyValue: Double,
  val message: String?
)

/** Everything this module keeps on the phone lives in one private SharedPreferences file. */
internal object MmPrefs {
  private const val FILE = "mm_native"
  private const val K_PAUSE = "pause_config"
  private const val K_LOG = "pause_log"
  private const val K_WIDGET = "widget_json"
  private const val GRACE_PREFIX = "grace_until_"
  private const val MAX_LOG = 200
  private val lock = Any()

  const val INSTAGRAM = "com.instagram.android"
  const val YOUTUBE = "com.google.android.youtube"
  const val FACEBOOK = "com.facebook.katana"
  const val WHATSAPP = "com.whatsapp"

  /** Apps the pause screen may be switched on for (must match packageNames in res/xml/mm_pause_service.xml). */
  val PAUSABLE: List<String> = listOf(INSTAGRAM, YOUTUBE, FACEBOOK)

  private val NAMES: Map<String, String> = mapOf(
    INSTAGRAM to "Instagram",
    YOUTUBE to "YouTube",
    FACEBOOK to "Facebook",
    WHATSAPP to "WhatsApp"
  )

  fun appName(pkg: String): String = NAMES[pkg] ?: "this app"

  fun prefs(ctx: Context): SharedPreferences =
    ctx.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun defaultConfig(): PauseConfig = PauseConfig(
    enabled = false,
    packages = listOf(INSTAGRAM),
    seconds = 10,
    graceMin = 10,
    hourlyValue = 0.0,
    message = null
  )

  fun parseConfig(o: JSONObject): PauseConfig {
    val d = defaultConfig()
    val arr: JSONArray? = o.optJSONArray("packages")
    val packages: List<String> = if (arr == null) {
      d.packages
    } else {
      val out = ArrayList<String>()
      for (i in 0 until arr.length()) {
        val p = arr.optString(i, "")
        if (p in PAUSABLE && p !in out) out.add(p)
      }
      out
    }
    val seconds = o.optInt("seconds", d.seconds).coerceIn(3, 60)
    val grace = o.optInt("graceMin", d.graceMin).coerceIn(1, 120)
    val rawValue = o.optDouble("hourlyValue", 0.0)
    val hourly = if (rawValue.isNaN() || rawValue < 0.0) 0.0 else rawValue.coerceAtMost(1_000_000.0)
    val message: String? = if (o.has("message") && !o.isNull("message")) {
      o.optString("message", "").trim().take(140).ifEmpty { null }
    } else {
      null
    }
    return PauseConfig(o.optBoolean("enabled", false), packages, seconds, grace, hourly, message)
  }

  fun configToJson(c: PauseConfig): JSONObject {
    val o = JSONObject()
    o.put("enabled", c.enabled)
    val arr = JSONArray()
    for (p in c.packages) arr.put(p)
    o.put("packages", arr)
    o.put("seconds", c.seconds)
    o.put("graceMin", c.graceMin)
    o.put("hourlyValue", c.hourlyValue)
    if (c.message != null) o.put("message", c.message)
    return o
  }

  fun readConfig(ctx: Context): PauseConfig {
    val raw = prefs(ctx).getString(K_PAUSE, null) ?: return defaultConfig()
    return try {
      parseConfig(JSONObject(raw))
    } catch (e: Exception) {
      defaultConfig()
    }
  }

  fun writeConfig(ctx: Context, json: String): PauseConfig {
    val c = parseConfig(JSONObject(json))
    prefs(ctx).edit().putString(K_PAUSE, configToJson(c).toString()).apply()
    return c
  }

  // region Grace period after "Open anyway"
  fun setGraceUntil(ctx: Context, pkg: String, untilMs: Long) {
    prefs(ctx).edit().putLong(GRACE_PREFIX + pkg, untilMs).apply()
  }

  fun inGrace(ctx: Context, pkg: String, nowMs: Long): Boolean =
    prefs(ctx).getLong(GRACE_PREFIX + pkg, 0L) > nowMs
  // endregion

  // region Pause log (last MAX_LOG entries)
  fun appendLog(ctx: Context, pkg: String, outcome: String, atMs: Long) {
    synchronized(lock) {
      val p = prefs(ctx)
      val arr = try {
        JSONArray(p.getString(K_LOG, "[]") ?: "[]")
      } catch (e: Exception) {
        JSONArray()
      }
      val entry = JSONObject()
      entry.put("at", atMs)
      entry.put("pkg", pkg)
      entry.put("outcome", outcome)
      arr.put(entry)
      val start = if (arr.length() > MAX_LOG) arr.length() - MAX_LOG else 0
      val trimmed = JSONArray()
      for (i in start until arr.length()) trimmed.put(arr.get(i))
      p.edit().putString(K_LOG, trimmed.toString()).apply()
    }
  }

  fun readLog(ctx: Context, sinceMs: Long): JSONArray {
    val out = JSONArray()
    val arr = try {
      JSONArray(prefs(ctx).getString(K_LOG, "[]") ?: "[]")
    } catch (e: Exception) {
      return out
    }
    for (i in 0 until arr.length()) {
      val o = arr.optJSONObject(i) ?: continue
      if (o.optLong("at", 0L) >= sinceMs) out.put(o)
    }
    return out
  }
  // endregion

  // region Widget payload (JSON pushed from JS)
  fun saveWidgetJson(ctx: Context, json: String) {
    prefs(ctx).edit().putString(K_WIDGET, json).apply()
  }

  fun widgetJson(ctx: Context): JSONObject? {
    val raw = prefs(ctx).getString(K_WIDGET, null) ?: return null
    return try {
      JSONObject(raw)
    } catch (e: Exception) {
      null
    }
  }
  // endregion
}
