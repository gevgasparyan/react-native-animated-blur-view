package com.animatedblurview

import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewGroup
import androidx.annotation.RequiresApi

/**
 * Records what is drawn behind [target] into a [RenderNode] that is blurred on the GPU.
 *
 * Only views drawn *before* the target are recorded: at every level of the tree, the
 * ancestor's background and the children below the branch that leads to the target.
 * Drawing a whole ancestor instead would include the target itself, and a render node
 * that contains itself crashes the renderer.
 *
 * Nothing is rasterised here. Views replay their existing display lists, so this is cheap
 * enough to run every frame.
 */
@RequiresApi(Build.VERSION_CODES.S)
internal class Backdrop(private val target: View) {
  private val node = RenderNode("AnimatedBlurView")
  private var radius = -1f

  fun update(sigma: Float) {
    val width = target.width
    val height = target.height
    if (width == 0 || height == 0) return
    node.setPosition(0, 0, width, height)
    setSigma(sigma)

    val canvas = node.beginRecording(width, height)
    try {
      drawBehind(canvas)
    } finally {
      node.endRecording()
    }
  }

  fun draw(canvas: Canvas) {
    if (node.hasDisplayList()) canvas.drawRenderNode(node)
  }

  /** CSS blur amounts are gaussian sigmas; Android takes a radius (sigma = 0.57735 * r + 0.5). */
  private fun setSigma(sigma: Float) {
    val next = ((sigma - 0.5f) / 0.57735f).coerceAtLeast(0f)
    if (next == radius) return
    radius = next
    node.setRenderEffect(
      if (next > 0f) RenderEffect.createBlurEffect(next, next, Shader.TileMode.CLAMP) else null
    )
  }

  private fun drawBehind(canvas: Canvas) {
    // From the root down to the target.
    val path = generateSequence(target) { it.parent as? View }.toList().asReversed()

    val rootToTarget = Matrix()
    for (i in 1 until path.size) rootToTarget.preConcat(childMatrix(path[i - 1], path[i]))
    val targetToRoot = Matrix()
    if (!rootToTarget.invert(targetToRoot)) return // scaled to 0, nothing visible
    canvas.concat(targetToRoot)

    for (i in 0 until path.size - 1) {
      val parent = path[i] as ViewGroup
      val branch = path[i + 1]
      parent.background?.let { background ->
        if (background.bounds.isEmpty) background.setBounds(0, 0, parent.width, parent.height)
        background.draw(canvas)
      }
      for (child in drawingOrder(parent)) {
        if (child === branch) break
        drawChild(canvas, parent, child)
      }
      canvas.concat(childMatrix(parent, branch))
    }
  }

  private fun drawChild(canvas: Canvas, parent: View, child: View) {
    if (child.visibility != View.VISIBLE || child.alpha <= 0f) return
    val save = canvas.save()
    canvas.concat(childMatrix(parent, child))
    if (child.alpha < 1f) canvas.saveLayerAlpha(null, (child.alpha * 255).toInt())
    // View.draw expects the scroll offset to be applied already.
    canvas.translate(-child.scrollX.toFloat(), -child.scrollY.toFloat())
    child.draw(canvas)
    canvas.restoreToCount(save)
  }

  private fun childMatrix(parent: View, child: View) = Matrix(child.matrix).apply {
    postTranslate((child.left - parent.scrollX).toFloat(), (child.top - parent.scrollY).toFloat())
  }

  /** Same order ViewGroup uses: custom order (React Native's zIndex) first, then elevation. */
  private fun drawingOrder(parent: ViewGroup): List<View> {
    val children = List(parent.childCount) { parent.getChildAt(parent.getChildDrawingOrder(it)) }
    return if (children.any { it.z != 0f }) children.sortedBy { it.z } else children
  }
}
