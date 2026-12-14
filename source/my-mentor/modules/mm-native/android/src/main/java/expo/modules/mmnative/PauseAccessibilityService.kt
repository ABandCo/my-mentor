package expo.modules.mmnative

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/**
 * Opt-in "pause before Instagram". The service is limited (res/xml/mm_pause_service.xml) to window-state changes from
 * Instagram, YouTube and Facebook, and cannot read window content. It only reads the event's package name, never its text,
 * then shows PauseActivity if the person switched the pause on for that app and is not inside a grace period.
 */
class PauseAccessibilityService : AccessibilityService() {
  private var lastLaunchAt = 0L
  private var lastLaunchPkg: String? = null

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    if (pkg !in MmPrefs.PAUSABLE) return
    val now = System.currentTimeMillis()
    try {
      val cfg = MmPrefs.readConfig(this)
      if (!cfg.enabled || pkg !in cfg.packages) return
      if (PauseActivity.isShowing) return
      if (MmPrefs.inGrace(this, pkg, now)) return
      // The same app often sends several events while it opens: show one pause, not several.
      if (pkg == lastLaunchPkg && now - lastLaunchAt < 3000L) return
      lastLaunchPkg = pkg
      lastLaunchAt = now
      val intent = Intent(this, PauseActivity::class.java)
      intent.putExtra(PauseActivity.EXTRA_PKG, pkg)
      intent.addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_NO_ANIMATION or
          Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
      )
      startActivity(intent)
    } catch (t: Throwable) {
      // Never crash the service: a missed pause is better than a broken phone feature.
    }
  }

  override fun onInterrupt() {
    // Nothing to stop: the service gives no spoken or haptic feedback.
  }
}
