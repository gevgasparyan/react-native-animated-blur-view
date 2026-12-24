package com.animatedblurview

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewTreeObserver
import android.view.animation.PathInterpolator

/**
 * Backdrop blur with an animatable amount.
 *
 * Needs Android 12 (API 31), the first version with a GPU blur. On older versions the
 * view stays transparent.
 */
class AnimatedBlurView(context: Context) : View(context) {
  var gradient = false
    set(value) {
      field = value
      invalidate()
    }

  private var amount = 0f
  private var didSetInitialAmount = false
  private var animator: ValueAnimator? = null

  private val backdrop = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Backdrop(this) else null

  // Runs before every frame of the window, so the blur follows anything moving behind it.
  private val onPreDraw = ViewTreeObserver.OnPreDrawListener {
    if (amount > 0f && isShown) updateBackdrop()
    true
  }
  private var observedTree: ViewTreeObserver? = null

  private val maskPaint = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) }

  init {
    setWillNotDraw(false)
  }

  // region Commands

  fun setInitialAmount(value: Float) {
    if (didSetInitialAmount) return
    didSetInitialAmount = true
    applyAmount(value)
  }

  fun setAmount(value: Float) {
    stop()
    applyAmount(value)
  }

  fun animateTo(value: Float, durationSeconds: Double, x1: Float, y1: Float, x2: Float, y2: Float) {
    stop()
    if (durationSeconds <= 0) {
      applyAmount(value)
      return
    }
    animator = ValueAnimator.ofFloat(amount, value).apply {
      duration = (durationSeconds * 1000).toLong()
      interpolator = PathInterpolator(x1, y1, x2, y2)
      addUpdateListener { applyAmount(it.animatedValue as Float) }
      start()
    }
  }

  fun pause() {
    animator?.pause()
  }

  fun resume() {
    animator?.resume()
  }

  fun stop() {
    animator?.cancel()
    animator = null
  }

  // endregion

  private fun applyAmount(value: Float) {
    amount = value.coerceAtLeast(0f)
    invalidate()
  }

  private fun updateBackdrop() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      backdrop?.update(amount * resources.displayMetrics.density)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (backdrop != null) {
      observedTree = viewTreeObserver.also { it.addOnPreDrawListener(onPreDraw) }
    }
  }

  override fun onDetachedFromWindow() {
    observedTree?.takeIf { it.isAlive }?.removeOnPreDrawListener(onPreDraw)
    observedTree = null
    super.onDetachedFromWindow()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    // linear-gradient(#000, #000, transparent)
    maskPaint.shader = LinearGradient(
      0f, 0f, 0f, h.toFloat(),
      intArrayOf(Color.BLACK, Color.BLACK, Color.TRANSPARENT), floatArrayOf(0f, 0.5f, 1f),
      Shader.TileMode.CLAMP,
    )
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || amount <= 0f) return
    // Software canvases (screenshots through View.draw) cannot draw render nodes.
    if (!canvas.isHardwareAccelerated) return
    val backdrop = backdrop ?: return
    if (!gradient) {
      backdrop.draw(canvas)
      return
    }
    val w = width.toFloat()
    val h = height.toFloat()
    val layer = canvas.saveLayer(0f, 0f, w, h, null)
    backdrop.draw(canvas)
    canvas.drawRect(0f, 0f, w, h, maskPaint)
    canvas.restoreToCount(layer)
  }
}
