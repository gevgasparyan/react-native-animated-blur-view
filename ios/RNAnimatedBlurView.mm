#import "RNAnimatedBlurView.h"

#import <react/renderer/components/RNAnimatedBlurViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/RNAnimatedBlurViewSpec/Props.h>
#import <react/renderer/components/RNAnimatedBlurViewSpec/RCTComponentViewHelpers.h>

#import <React/RCTFabricComponentsPlugins.h>

using namespace facebook::react;

/// Blur amount that maps to the full system effect. Larger amounts are clamped.
static const CGFloat kMaxAmount = 40;

#pragma mark - Easing

struct CubicBezier {
  double x1 = 0, y1 = 0, x2 = 1, y2 = 1;

  static double sample(double a, double b, double t)
  {
    const double u = 1 - t;
    return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
  }

  /// Progress for elapsed fraction `x`. x(t) is monotonic, so bisection always converges.
  double solve(double x) const
  {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    double low = 0, high = 1, t = x;
    for (int i = 0; i < 24; i++) {
      if (sample(x1, x2, t) < x) {
        low = t;
      } else {
        high = t;
      }
      t = (low + high) / 2;
    }
    return sample(y1, y2, t);
  }
};

#pragma mark - Helpers

/// CADisplayLink retains its target; this keeps it from retaining the view.
@interface RNAnimatedBlurDisplayLinkTarget : NSObject
@property (nonatomic, copy) void (^onFrame)(void);
@end

@implementation RNAnimatedBlurDisplayLinkTarget
- (void)tick
{
  self.onFrame();
}
@end

/// Opaque top half fading to clear at the bottom: `linear-gradient(#000, #000, transparent)`.
@interface RNAnimatedBlurGradientMask : UIView
@end

@implementation RNAnimatedBlurGradientMask
+ (Class)layerClass
{
  return [CAGradientLayer class];
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    CAGradientLayer *layer = (CAGradientLayer *)self.layer;
    layer.colors =
        @[ (id)UIColor.blackColor.CGColor, (id)UIColor.blackColor.CGColor, (id)UIColor.clearColor.CGColor ];
    layer.locations = @[ @0, @0.5, @1 ];
  }
  return self;
}
@end

#pragma mark - View

/**
 Backdrop blur with an animatable amount.

 UIKit only offers fixed blur effects, so the effect is driven by a paused
 UIViewPropertyAnimator: `fractionComplete` picks any amount between none and the
 full blur. The tint layers are hidden, which leaves a plain gaussian blur.
 */
@interface RNAnimatedBlurView () <RCTRNAnimatedBlurViewViewProtocol>
@end

@implementation RNAnimatedBlurView {
  UIVisualEffectView *_effectView;
  UIViewPropertyAnimator *_animator;
  CGFloat _amount;
  BOOL _gradient;
  BOOL _didSetInitialAmount;

  CADisplayLink *_displayLink;
  CGFloat _fromAmount;
  CGFloat _toAmount;
  CFTimeInterval _duration;
  CFTimeInterval _startTime;
  CFTimeInterval _pausedAt; // 0 = not paused
  CubicBezier _easing;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<RNAnimatedBlurViewComponentDescriptor>();
}

/// The effect is rebuilt per window anyway, so recycling would only risk stale state.
+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const RNAnimatedBlurViewProps>();
    _props = defaultProps;

    _effectView = [[UIVisualEffectView alloc] initWithEffect:nil];
    _effectView.userInteractionEnabled = NO;
    self.contentView = _effectView;

    [NSNotificationCenter.defaultCenter addObserver:self
                                           selector:@selector(willEnterForeground)
                                               name:UIApplicationWillEnterForegroundNotification
                                             object:nil];
  }
  return self;
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_displayLink invalidate];
  // A UIViewPropertyAnimator must not be released while paused.
  [_animator stopAnimation:YES];
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &newProps = *std::static_pointer_cast<const RNAnimatedBlurViewProps>(props);
  if (!_didSetInitialAmount) {
    _didSetInitialAmount = YES;
    _amount = newProps.initialAmount;
    [self applyAmount];
  }
  if (_gradient != newProps.gradient) {
    _gradient = newProps.gradient;
    [self updateMask];
  }
  [super updateProps:props oldProps:oldProps];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTRNAnimatedBlurViewHandleCommand(self, commandName, args);
}

#pragma mark Effect

- (void)rebuildEffect
{
  [_animator stopAnimation:YES];
  _effectView.effect = nil;
  __weak UIVisualEffectView *effectView = _effectView;
  _animator = [[UIViewPropertyAnimator alloc]
      initWithDuration:1
                 curve:UIViewAnimationCurveLinear
            animations:^{
              effectView.effect = [UIBlurEffect effectWithStyle:UIBlurEffectStyleRegular];
            }];
  _animator.pausesOnCompletion = YES;
  [_animator pauseAnimation];
  [self hideTint];
  [self applyAmount];
}

- (void)hideTint
{
  for (UIView *subview in _effectView.subviews) {
    if (![NSStringFromClass(subview.class) containsString:@"Backdrop"]) {
      subview.alpha = 0;
    }
  }
}

- (void)applyAmount
{
  const CGFloat fraction = MIN(MAX(_amount / kMaxAmount, 0), 1);
  // Hiding at 0 removes the backdrop pass entirely.
  _effectView.hidden = fraction < 0.001;
  _animator.fractionComplete = fraction;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window) {
    [self rebuildEffect];
  } else {
    [_animator stopAnimation:YES];
    _animator = nil;
  }
}

/// iOS finishes paused property animators while the app is in background.
- (void)willEnterForeground
{
  if (self.window) {
    [self rebuildEffect];
  }
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  [self updateMask];
  [self hideTint];
}

- (void)updateMask
{
  if (!_gradient) {
    _effectView.maskView = nil;
    return;
  }
  UIView *mask = _effectView.maskView ?: [RNAnimatedBlurGradientMask new];
  mask.frame = _effectView.bounds;
  _effectView.maskView = mask;
}

#pragma mark Commands

- (void)animateTo:(double)amount
         duration:(double)duration
               x1:(double)x1
               y1:(double)y1
               x2:(double)x2
               y2:(double)y2
{
  if (duration <= 0) {
    [self setAmount:amount];
    return;
  }
  _fromAmount = _amount;
  _toAmount = amount;
  _duration = duration;
  _easing = {x1, y1, x2, y2};
  _startTime = CACurrentMediaTime();
  _pausedAt = 0;
  [self startDisplayLink];
}

- (void)setAmount:(double)amount
{
  [self stopDisplayLink];
  _pausedAt = 0;
  _amount = amount;
  [self applyAmount];
}

- (void)pause
{
  if (!_displayLink) return;
  _pausedAt = CACurrentMediaTime();
  [self stopDisplayLink];
}

- (void)resume
{
  if (_pausedAt == 0) return;
  _startTime += CACurrentMediaTime() - _pausedAt;
  _pausedAt = 0;
  [self startDisplayLink];
}

- (void)startDisplayLink
{
  if (_displayLink) return;
  RNAnimatedBlurDisplayLinkTarget *target = [RNAnimatedBlurDisplayLinkTarget new];
  __weak __typeof(self) weakSelf = self;
  target.onFrame = ^{
    [weakSelf step];
  };
  _displayLink = [CADisplayLink displayLinkWithTarget:target selector:@selector(tick)];
  [_displayLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}

- (void)stopDisplayLink
{
  [_displayLink invalidate];
  _displayLink = nil;
}

- (void)step
{
  const double elapsed = MIN(MAX((CACurrentMediaTime() - _startTime) / _duration, 0), 1);
  _amount = _fromAmount + (_toAmount - _fromAmount) * _easing.solve(elapsed);
  [self applyAmount];
  if (elapsed >= 1) {
    [self stopDisplayLink];
  }
}

@end

Class<RCTComponentViewProtocol> RNAnimatedBlurViewCls(void)
{
  return RNAnimatedBlurView.class;
}
