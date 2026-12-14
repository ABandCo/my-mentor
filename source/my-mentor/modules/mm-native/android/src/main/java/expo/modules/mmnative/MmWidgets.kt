package expo.modules.mmnative

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.text.SpannableString
import android.text.Spanned
import android.text.style.StrikethroughSpan
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** "My Mentor · Today": date, One Thing, habits (compact line) and goals. Display only; a tap opens the app. */
class MmTodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) MmWidgets.renderToday(context, appWidgetManager, id)
  }
}

/** "My Mentor · Goals": each goal with % and whether today moved it closer, plus one motivating line. */
class MmGoalsWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) MmWidgets.renderGoals(context, appWidgetManager, id)
  }
}

internal object MmWidgets {
  private const val MAX_HABITS = 12
  private const val MAX_GOALS = 4

  fun refreshAll(ctx: Context): Boolean {
    return try {
      val mgr = AppWidgetManager.getInstance(ctx) ?: return false
      for (id in mgr.getAppWidgetIds(ComponentName(ctx, MmTodayWidget::class.java))) renderToday(ctx, mgr, id)
      for (id in mgr.getAppWidgetIds(ComponentName(ctx, MmGoalsWidget::class.java))) renderGoals(ctx, mgr, id)
      true
    } catch (t: Throwable) {
      false
    }
  }

  private fun openAppIntent(ctx: Context): PendingIntent? {
    val launch: Intent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(
      ctx,
      0,
      launch,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  /** "2026-12-14" for today on this phone, to notice a payload left over from an earlier day. */
  private fun todayKey(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun isStale(data: JSONObject): Boolean {
    val day = data.optString("day", "")
    return day.isNotEmpty() && day != todayKey()
  }

  private fun habitsLine(arr: JSONArray?, stale: Boolean): String {
    if (arr == null || arr.length() == 0) return ""
    val parts = ArrayList<String>()
    val n = minOf(arr.length(), MAX_HABITS)
    for (i in 0 until n) {
      val h = arr.optJSONObject(i) ?: continue
      val name = h.optString("name", "").trim()
      if (name.isEmpty()) continue
      val done = !stale && h.optBoolean("done", false)
      parts.add((if (done) "✓ " else "○ ") + name.take(24))
    }
    var line = parts.joinToString("   ")
    if (arr.length() > MAX_HABITS) line += "   +" + (arr.length() - MAX_HABITS)
    return line
  }

  private fun goalLine(g: JSONObject, stale: Boolean): String? {
    val title = g.optString("title", "").trim()
    if (title.isEmpty()) return null
    val sb = StringBuilder("🎯 ").append(title.take(32))
    if (g.has("pct") && !g.isNull("pct")) {
      val pct = g.optDouble("pct", Double.NaN)
      if (!pct.isNaN()) sb.append(" · ").append(Math.round(pct.coerceIn(0.0, 100.0))).append("%")
    }
    val closer = if (stale || !g.has("closer") || g.isNull("closer")) "" else g.optString("closer", "")
    when (closer) {
      "yes" -> sb.append(" · closer today ✓")
      "small" -> sb.append(" · small step today")
      "no" -> sb.append(" · not yet today")
      else -> sb.append(" · log today?")
    }
    return sb.toString()
  }

  private fun goalsText(arr: JSONArray?, stale: Boolean): String {
    if (arr == null) return ""
    val lines = ArrayList<String>()
    for (i in 0 until arr.length()) {
      if (lines.size >= MAX_GOALS) break
      val g = arr.optJSONObject(i) ?: continue
      val line = goalLine(g, stale) ?: continue
      lines.add(line)
    }
    return lines.joinToString("\n")
  }

  fun renderToday(ctx: Context, mgr: AppWidgetManager, id: Int) {
    val views = RemoteViews(ctx.packageName, R.layout.mm_widget_today)
    val open = openAppIntent(ctx)
    if (open != null) views.setOnClickPendingIntent(R.id.mm_w_root, open)
    val data = MmPrefs.widgetJson(ctx)
    if (data == null) {
      views.setTextViewText(R.id.mm_w_title, ctx.getString(R.string.mm_widget_title))
      views.setTextViewText(R.id.mm_w_one, ctx.getString(R.string.mm_widget_empty))
      views.setTextViewText(R.id.mm_w_habits, "")
      views.setTextViewText(R.id.mm_w_goals, "")
      views.setViewVisibility(R.id.mm_w_foot, View.GONE)
      mgr.updateAppWidget(id, views)
      return
    }
    val stale = isStale(data)
    val date = data.optString("date", "").trim()
    views.setTextViewText(R.id.mm_w_title, if (date.isEmpty()) "My Mentor · Today" else "My Mentor · $date")

    val one = data.optJSONObject("oneThing")
    val oneText = one?.optString("text", "")?.trim() ?: ""
    if (oneText.isNotEmpty() && !stale) {
      if (one != null && one.optBoolean("done", false)) {
        val s = SpannableString("✓ One Thing: $oneText")
        s.setSpan(StrikethroughSpan(), 2, s.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        views.setTextViewText(R.id.mm_w_one, s)
      } else {
        views.setTextViewText(R.id.mm_w_one, "⭐ One Thing: $oneText")
      }
    } else {
      views.setTextViewText(R.id.mm_w_one, "⭐ One Thing: not set yet")
    }

    views.setTextViewText(R.id.mm_w_habits, habitsLine(data.optJSONArray("habits"), stale))
    views.setTextViewText(R.id.mm_w_goals, goalsText(data.optJSONArray("goals"), stale))
    if (stale) {
      views.setTextViewText(R.id.mm_w_foot, "New day: open My Mentor to refresh")
      views.setViewVisibility(R.id.mm_w_foot, View.VISIBLE)
    } else {
      views.setViewVisibility(R.id.mm_w_foot, View.GONE)
    }
    mgr.updateAppWidget(id, views)
  }

  fun renderGoals(ctx: Context, mgr: AppWidgetManager, id: Int) {
    val views = RemoteViews(ctx.packageName, R.layout.mm_widget_goals)
    val open = openAppIntent(ctx)
    if (open != null) views.setOnClickPendingIntent(R.id.mm_g_root, open)
    val data = MmPrefs.widgetJson(ctx)
    val stale = data != null && isStale(data)
    val goals = if (data == null) "" else goalsText(data.optJSONArray("goals"), stale)
    if (goals.isEmpty()) {
      views.setTextViewText(R.id.mm_g_list, if (data == null) ctx.getString(R.string.mm_widget_empty) else "No goals yet. Open My Mentor to add one.")
    } else {
      views.setTextViewText(R.id.mm_g_list, goals)
    }
    val line = if (data == null) "" else if (stale) "New day: open My Mentor to refresh" else data.optString("line", "").trim()
    if (line.isEmpty()) {
      views.setViewVisibility(R.id.mm_g_line, View.GONE)
    } else {
      views.setTextViewText(R.id.mm_g_line, line.take(160))
      views.setViewVisibility(R.id.mm_g_line, View.VISIBLE)
    }
    mgr.updateAppWidget(id, views)
  }
}
