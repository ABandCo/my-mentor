package expo.modules.mmnative

import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.NumberFormat
import java.util.Locale

/**
 * The calm pause screen shown before Instagram / YouTube / Facebook (only when the person switched it on).
 * Light warm palette; "Go back" sends the person to the home screen; "Open anyway" unlocks after a short countdown and then
 * leaves that app alone for the grace period. Every outcome is logged on the phone only (MmPrefs pause log).
 */
class PauseActivity : Activity() {
  companion object {
    const val EXTRA_PKG = "expo.modules.mmnative.PKG"

    /** True while the pause screen is on screen, so the service never stacks a second one. */
    @Volatile
    var isShowing = false

    private const val WARM_WHITE = "#FBF7EF"
    private const val SAGE = "#4F7A63"
    private const val PEACH_SOFT = "#FBE3D3"
    private const val PEACH_LINE = "#F3CDB4"
    private const val INK = "#1F2D26"
    private const val MUTED = "#6B7A72"
    private const val DISABLED_BG = "#EFE8DA"
  }

  private val handler = Handler(Looper.getMainLooper())
  private var pkg: String = MmPrefs.INSTAGRAM
  private var appName: String = "Instagram"
  private var decided = false
  private var remaining = 10
  private var openButton: TextView? = null
  private var countText: TextView? = null
  private var usageText: TextView? = null
  private var breath: ObjectAnimator? = null

  private val tick = object : Runnable {
    override fun run() {
      remaining -= 1
      renderCountdown()
      if (remaining > 0) handler.postDelayed(this, 1000L)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    pkg = intent?.getStringExtra(EXTRA_PKG) ?: MmPrefs.INSTAGRAM
    appName = MmPrefs.appName(pkg)
    val cfg = MmPrefs.readConfig(this)
    remaining = cfg.seconds
    setContentView(buildUi(cfg))
    renderCountdown()
    if (remaining > 0) handler.postDelayed(tick, 1000L)
    loadTodayMinutes(cfg)
  }

  override fun onStart() {
    super.onStart()
    isShowing = true
  }

  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    // Pressing Home on the pause screen is also going back.
    decide("went_back")
  }

  override fun onStop() {
    super.onStop()
    isShowing = false
    if (!isChangingConfigurations) finish()
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    breath?.cancel()
    breath = null
    super.onDestroy()
  }

  @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
  override fun onBackPressed() {
    goBack()
  }

  // region Actions
  private fun decide(outcome: String) {
    if (decided) return
    decided = true
    try {
      MmPrefs.appendLog(this, pkg, outcome, System.currentTimeMillis())
    } catch (t: Throwable) {
      // logging must never block the person
    }
  }

  private fun goBack() {
    decide("went_back")
    try {
      val home = Intent(Intent.ACTION_MAIN)
      home.addCategory(Intent.CATEGORY_HOME)
      home.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      startActivity(home)
    } catch (t: Throwable) {
      // no launcher found: just close the pause screen
    }
    finish()
  }

  private fun openAnyway() {
    if (remaining > 0) return
    val now = System.currentTimeMillis()
    try {
      val cfg = MmPrefs.readConfig(this)
      MmPrefs.setGraceUntil(this, pkg, now + cfg.graceMin * 60_000L)
    } catch (t: Throwable) {
      // continue
    }
    decide("opened")
    try {
      val launch = packageManager.getLaunchIntentForPackage(pkg)
      if (launch != null) {
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(launch)
      }
    } catch (t: Throwable) {
      // the app is underneath anyway
    }
    finish()
  }
  // endregion

  // region UI
  private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

  private fun text(value: String, sp: Float, color: String, bold: Boolean = false): TextView {
    val t = TextView(this)
    t.text = value
    t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
    t.setTextColor(Color.parseColor(color))
    t.gravity = Gravity.CENTER_HORIZONTAL
    if (bold) t.setTypeface(t.typeface, Typeface.BOLD)
    return t
  }

  private fun rounded(fill: String, radiusDp: Int, stroke: String? = null): GradientDrawable {
    val g = GradientDrawable()
    g.shape = GradientDrawable.RECTANGLE
    g.cornerRadius = dp(radiusDp).toFloat()
    g.setColor(Color.parseColor(fill))
    if (stroke != null) g.setStroke(dp(1), Color.parseColor(stroke))
    return g
  }

  private fun lp(topDp: Int, height: Int = LinearLayout.LayoutParams.WRAP_CONTENT): LinearLayout.LayoutParams {
    val p = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height)
    p.topMargin = dp(topDp)
    return p
  }

  private fun buildUi(cfg: PauseConfig): View {
    val scroll = ScrollView(this)
    scroll.setBackgroundColor(Color.parseColor(WARM_WHITE))
    scroll.isFillViewport = true

    val col = LinearLayout(this)
    col.orientation = LinearLayout.VERTICAL
    col.gravity = Gravity.CENTER_HORIZONTAL or Gravity.CENTER_VERTICAL
    col.setPadding(dp(28), dp(40), dp(28), dp(32))
    scroll.addView(col, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))

    col.addView(text("A SHORT PAUSE", 13f, SAGE, bold = true), lp(0))

    // Breathing circle
    val circleBox = FrameLayout(this)
    val circle = View(this)
    val oval = GradientDrawable()
    oval.shape = GradientDrawable.OVAL
    oval.setColor(Color.parseColor(PEACH_SOFT))
    oval.setStroke(dp(2), Color.parseColor(PEACH_LINE))
    circle.background = oval
    val cp = FrameLayout.LayoutParams(dp(132), dp(132))
    cp.gravity = Gravity.CENTER
    circleBox.addView(circle, cp)
    val breatheLabel = text("Breathe", 16f, SAGE, bold = true)
    val bp = FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT)
    bp.gravity = Gravity.CENTER
    circleBox.addView(breatheLabel, bp)
    col.addView(circleBox, lp(20, dp(160)))
    val anim = ObjectAnimator.ofPropertyValuesHolder(
      circle,
      PropertyValuesHolder.ofFloat(View.SCALE_X, 0.78f, 1.08f),
      PropertyValuesHolder.ofFloat(View.SCALE_Y, 0.78f, 1.08f)
    )
    anim.duration = 4000L
    anim.repeatCount = ValueAnimator.INFINITE
    anim.repeatMode = ValueAnimator.REVERSE
    anim.start()
    breath = anim

    col.addView(text("Breathe in slowly… and out.", 20f, INK), lp(16))
    col.addView(text("What were you about to do?", 26f, INK, bold = true), lp(14))
    val msg = cfg.message
    if (msg != null) col.addView(text(msg, 16f, MUTED), lp(10))

    val usage = text("", 15f, INK)
    usage.background = rounded(PEACH_SOFT, 14)
    usage.setPadding(dp(14), dp(10), dp(14), dp(10))
    usage.visibility = View.GONE
    col.addView(usage, lp(18))
    usageText = usage

    val goBackButton = text("Go back", 18f, "#FFFFFF", bold = true)
    goBackButton.gravity = Gravity.CENTER
    goBackButton.background = rounded(SAGE, 16)
    goBackButton.isClickable = true
    goBackButton.isFocusable = true
    goBackButton.contentDescription = "Go back to the home screen"
    goBackButton.setOnClickListener { goBack() }
    col.addView(goBackButton, lp(28, dp(56)))

    val open = text("", 15f, MUTED)
    open.gravity = Gravity.CENTER
    open.isClickable = true
    open.isFocusable = true
    open.setOnClickListener { openAnyway() }
    col.addView(open, lp(12, dp(50)))
    openButton = open

    val count = text("", 13f, MUTED)
    col.addView(count, lp(8))
    countText = count

    return scroll
  }

  private fun renderCountdown() {
    val open = openButton ?: return
    val ready = remaining <= 0
    open.text = "Open $appName anyway"
    open.isEnabled = ready
    open.alpha = if (ready) 1f else 0.6f
    open.setTextColor(Color.parseColor(if (ready) SAGE else MUTED))
    open.background = if (ready) rounded(WARM_WHITE, 16, SAGE) else rounded(DISABLED_BG, 16)
    open.contentDescription = if (ready) "Open $appName anyway" else "Open $appName anyway, available in $remaining seconds"
    countText?.text = if (ready) "Your choice. No judgement either way." else "You can open $appName in $remaining s"
  }

  private fun loadTodayMinutes(cfg: PauseConfig) {
    val ctx = applicationContext
    Thread {
      try {
        if (!MmUsage.hasAccess(ctx)) return@Thread
        val minutes = MmUsage.minutes(ctx, listOf(pkg), MmUsage.startOfToday(), System.currentTimeMillis())[pkg] ?: 0L
        var line = "$appName today: $minutes min"
        if (cfg.hourlyValue > 0.0 && minutes > 0L) {
          val rupees = Math.round(minutes * cfg.hourlyValue / 60.0)
          val fmt = NumberFormat.getIntegerInstance(Locale.forLanguageTag("en-IN"))
          line += " · about ₹" + fmt.format(rupees) + " of your time"
        }
        runOnUiThread {
          if (!isFinishing) {
            usageText?.text = line
            usageText?.visibility = View.VISIBLE
          }
        }
      } catch (t: Throwable) {
        // minutes are a nice-to-have on this screen
      }
    }.start()
  }
  // endregion
}
