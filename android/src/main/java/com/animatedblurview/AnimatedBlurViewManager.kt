package com.animatedblurview

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.viewmanagers.RNAnimatedBlurViewManagerDelegate
import com.facebook.react.viewmanagers.RNAnimatedBlurViewManagerInterface

@ReactModule(name = AnimatedBlurViewManager.NAME)
class AnimatedBlurViewManager :
  SimpleViewManager<AnimatedBlurView>(), RNAnimatedBlurViewManagerInterface<AnimatedBlurView> {

  private val delegate = RNAnimatedBlurViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AnimatedBlurView> = delegate

  override fun getName() = NAME

  override fun createViewInstance(context: ThemedReactContext) = AnimatedBlurView(context)

  @ReactProp(name = "initialAmount")
  override fun setInitialAmount(view: AnimatedBlurView, value: Double) = view.setInitialAmount(value.toFloat())

  @ReactProp(name = "gradient")
  override fun setGradient(view: AnimatedBlurView, value: Boolean) {
    view.gradient = value
  }

  override fun animateTo(
    view: AnimatedBlurView,
    amount: Double,
    duration: Double,
    x1: Double,
    y1: Double,
    x2: Double,
    y2: Double,
  ) = view.animateTo(amount.toFloat(), duration, x1.toFloat(), y1.toFloat(), x2.toFloat(), y2.toFloat())

  override fun setAmount(view: AnimatedBlurView, amount: Double) = view.setAmount(amount.toFloat())

  override fun pause(view: AnimatedBlurView) = view.pause()

  override fun resume(view: AnimatedBlurView) = view.resume()

  override fun onDropViewInstance(view: AnimatedBlurView) {
    super.onDropViewInstance(view)
    view.stop()
  }

  companion object {
    const val NAME = "RNAnimatedBlurView"
  }
}
