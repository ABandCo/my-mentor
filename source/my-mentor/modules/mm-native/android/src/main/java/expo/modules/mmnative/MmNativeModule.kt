package expo.modules.mmnative

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.text.TextUtils
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

/**
 * JS name "MmNative". Plain types only (strings, numbers, booleans, string lists); structured data crosses as JSON strings
 * so nothing depends on record conversion. The JS wrapper is src/lib/native/mm-native.ts.
 */
class MmNativeModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("My Mentor native module: Android context is not ready")

  override fun definition() = ModuleDefinition {
    Name("MmNative")

    // region Usage access (automatic app minutes)
    Function<Boolean>("hasUsageAccess") {
      MmUsage.hasAccess(context)
    }

    Function<Boolean>("openUsageAccessSettings") {
      openSettings(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    AsyncFunction("getUsageMinutesJson") { packages: List<String>, startMs: Double, endMs: Double ->
      val minutes = MmUsage.minutes(context, packages, startMs.toLong(), endMs.toLong())
      val o = JSONObject()
      for ((pkg, m) in minutes) o.put(pkg, m)
      o.toString()
    }
    // endregion

    // region Pause before apps
    Function<Boolean>("isPauseServiceEnabled") {
      isServiceEnabled(context)
    }

    Function<Boolean>("openAccessibilitySettings") {
      openSettings(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }

    Function<Boolean>("openAppDetails") {
      val ctx = context
      openSettings(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)))
    }

    Function("setPauseConfigJson") { json: String ->
      MmPrefs.configToJson(MmPrefs.writeConfig(context, json)).toString()
    }

    Function<String>("getPauseConfigJson") {
      MmPrefs.configToJson(MmPrefs.readConfig(context)).toString()
    }

    Function("getPauseLogJson") { sinceMs: Double ->
      MmPrefs.readLog(context, sinceMs.toLong()).toString()
    }
    // endregion

    // region Home-screen widgets
    Function("updateWidgets") { json: String ->
      val ctx = context
      MmPrefs.saveWidgetJson(ctx, json)
      MmWidgets.refreshAll(ctx)
    }
    // endregion
  }

  private fun openSettings(intent: Intent): Boolean {
    val activity = appContext.currentActivity
    return try {
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
      true
    } catch (e: Exception) {
      // Some phones lack a specific screen: fall back to the main Settings screen.
      try {
        val fallback = Intent(Settings.ACTION_SETTINGS)
        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(fallback)
        true
      } catch (e2: Exception) {
        false
      }
    }
  }

  companion object {
    fun isServiceEnabled(ctx: Context): Boolean {
      val expected = ComponentName(ctx, PauseAccessibilityService::class.java)
      val enabled = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?: return false
      val splitter = TextUtils.SimpleStringSplitter(':')
      splitter.setString(enabled)
      while (splitter.hasNext()) {
        val c = ComponentName.unflattenFromString(splitter.next())
        if (c != null && c == expected) return true
      }
      return false
    }
  }
}
