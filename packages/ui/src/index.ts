export { config as tamaguiConfig } from './tamagui.config';
export { DESKTOP_MIN_WIDTH_PX, DESKTOP_RANGE_MIN_PX, TABLET_RANGE_MIN_PX } from './breakpoints';
export * as floodlight from './tokens/floodlight.generated';
export {
  BRAND_READ_TIMEOUT_MS,
  COMPILED_BRAND,
  parseTenantBrand,
  readTenantBrand,
  tenantBrandFrom,
} from './theme/tenant-brand';
export { applyTenantBrand } from './theme/apply-tenant-brand';
export { deriveBrandTheme } from './tokens/brand-theme';
export { createThemeStyleFlush } from './theme/theme-style-flush';

export { Screen } from './components/screen';
export { Card } from './components/card/card';
export { RowGroup } from './components/row-group/row-group';
export { Title } from './components/title';
export { Body } from './components/body';
export { Muted } from './components/muted';
export { SectionTitle } from './components/section-title';
export { Row } from './components/row';
export { TYPE_ROLE_STYLES } from './components/typography';
export { KitText as Text } from './components/kit-text';
export { DISPLAY_FONT_ASSETS, TYPE_SCALE, urduMetrics, type TypeRole } from './fonts';
export { DangerButton } from './components/danger-button';
export { GhostButton } from './components/ghost-button';
export { OutlineButton } from './components/outline-button';
export { PrimaryButton } from './components/primary-button/primary-button';
export type { KitButtonProps } from './components/kit-button/kit-button';
export { IconButton } from './components/icon-button/icon-button';
export { Badge } from './components/badge';
export type { BadgeTone } from './components/badge';
export { StatusChip } from './components/status-chip/status-chip';
export type { StatusChipIcon, StatusChipTone } from './components/status-chip/status-chip-tokens';
export { FilterChip } from './components/filter-chip';
export { CheckboxChip } from './components/checkbox-chip';
export { Avatar } from './components/avatar/avatar';
export { avatarColors, avatarInitials, avatarSlot } from './components/avatar/avatar-color';
export { Icon } from './components/icon';
export { Ltr } from './components/ltr';
export { isRtl, ltrIsolate } from './components/bidi';
export { ListRow } from './components/list-row';
export { QueueRow } from './components/queue-row/queue-row';
export { Menu } from './components/menu/menu';
export type { MenuItemSpec, MenuProps } from './components/menu/menu-types';
export { AlertBanner } from './components/alert-banner';
export type { AlertBannerTone } from './components/alert-banner';
export { LoadingState } from './components/loading-state';
export { EmptyState } from './components/empty-state';
export { ErrorState } from './components/error-state';
export { Skeleton } from './components/skeleton/skeleton';
export { SkeletonCircle } from './components/skeleton/skeleton-circle';
export { SkeletonRegion } from './components/skeleton/skeleton-region';
export { FormField } from './components/form-field/form-field';
export { FormSection } from './components/form-section';
export type { FormFieldHandle } from './components/form-field-handle';
export type { FormFieldProps } from './components/form-field/form-field';
export { GramsStepper } from './components/grams-stepper/grams-stepper';
export type { GramsStepperProps } from './components/grams-stepper/grams-stepper';
export type { KitHaptic } from './components/grams-stepper/use-grams-stepper';
export { PhoneField } from './components/phone-field/phone-field';
export type { PhoneCountry, PhoneFieldProps } from './components/phone-field/phone-field-types';
export { HeightField } from './components/height-field';
export type { HeightFieldProps } from './components/height-field';
export { SignaturePad } from './components/signature-pad/signature-pad';
export { useSignatureCanvas } from './components/signature-pad/use-signature-canvas';
export type {
  SignatureLook,
  Stroke as SignatureStroke,
} from './components/signature-pad/signature-strokes';
export type {
  SignaturePadProps,
  SignatureSurface,
  SignatureSurfaceProps,
} from './components/signature-pad/signature-pad-types';
export { ConfirmDialog } from './components/confirm-dialog/confirm-dialog';
export type { ConfirmDialogProps } from './components/confirm-dialog/confirm-dialog-types';
export { GymosSideSheet } from './components/gymos-side-sheet/gymos-side-sheet';
export type { TamaguiElement } from 'tamagui';
export { DataTable } from './components/data-table/data-table';
export { DATA_TABLE_ROW_HEIGHT } from './components/data-table/data-table-model';
export type { DataTableColumn, DataTableSort } from './components/data-table/data-table-model';
export { useFocusChain } from './components/use-focus-chain';
export type { FocusChainBind, UseFocusChainOptions } from './components/use-focus-chain';
export { FormKeyboardRoot } from './components/form-keyboard-root/form-keyboard-root';
export {
  DateField,
  calendarDateYearsAgo,
  todayCalendarDate,
  toCalendarDate,
  type DateFieldTrigger,
} from './components/date-field/date-field';
export { trapTab } from './components/focus-trap';
export { IosSwitch } from './components/ios-switch/ios-switch';
export { PageHeader } from './components/page-header';
export { StickyFormFooter } from './components/sticky-form-footer';
export { StickyHeader } from './components/sticky-header/sticky-header';
export { Stat } from './components/stat';
export { DeltaChip } from './components/delta-chip';
export { StatPill } from './components/stat-pill';
export { GoalTag } from './components/goal-tag';
export { MetricHero } from './components/metric-hero';
export { SegmentedControl } from './components/segmented-control/segmented-control';
export { Tabs } from './components/tabs';
export type { SegmentOption } from './components/segmented-control/segment-types';
export type { TabItem } from './components/tabs';
export { PaceSlider } from './components/pace-slider/pace-slider';
export type {
  PaceSliderTick,
  PaceSliderTone,
  PaceSliderWarning,
} from './components/pace-slider/pace-slider';
export { AppErrorBoundary } from './components/error-boundary';
export { WeightChart } from './components/weight-chart/weight-chart';
export type {
  WeightPoint,
  WeightChartProps,
  WeightChartMilestone,
} from './components/weight-chart/weight-chart';
export { FadeIn } from './motion/fade-in';
export { StaggerItem } from './motion/stagger-item';
export { GradientRing } from './components/gradient-ring';
export type { GradientRingRole } from './components/gradient-ring';
export { DualRings } from './components/dual-rings';
export { WeaveLine } from './components/weave-line/weave-line';
export type { WeaveLineMode } from './components/weave-line/weave-line';
export { NotificationRow } from './components/notification-row';
export { GymosModal } from './components/gymos-modal';
export { GymosSheet } from './components/gymos-sheet/gymos-sheet';
export {
  gymosSheetFrameRadius,
  gymosSheetOverlayColor,
  gymosSheetTransition,
} from './components/gymos-sheet/gymos-sheet-motion';
export { Image } from 'react-native';
export {
  ToastHost,
  dismissToast,
  dismissToasts,
  stayToast,
  toast,
} from './components/toast/toast-host';
export type { ToastAction, ToastMessage, ToastVariant } from './components/toast/toast-host';
export * as motion from './motion/tokens';
export { useReducedMotion } from './motion/use-reduced-motion';
export { RollingNumber } from './motion/rolling-number';
export { DrawPath } from './motion/draw-path';
export { Reveal } from './motion/reveal';
export { Stamp } from './motion/stamp';
export { PressScale } from './motion/press-scale';
export { SkeletonCrossfade } from './motion/skeleton-crossfade';
export { ListRowMotion } from './motion/list-row-motion';
export type {
  DrawPathProps,
  PressScaleProps,
  RevealProps,
  RollingNumberProps,
  SkeletonCrossfadeProps,
} from './motion/types';
export * from './icons';
export type { GymosIcon } from './icons';
export {
  GLASS_SURFACES,
  MAX_GLASS_LAYERS,
  PHONE_BLUR_MAX_PX,
  glassBlurPx,
  glassPaint,
  isSolidUnder,
  resolveGlassLook,
  tierOf,
} from './glass/rules';
export type {
  GlassLook,
  GlassOverlay,
  GlassPaint,
  GlassSignals,
  GlassSurfaceKind,
  GlassTier,
} from './glass/rules';
export { GLASS_CLASS, GLASS_STYLE_HREF, glassWebCss } from './glass/web-css';
export type { GlassCssKey } from './glass/web-css';
export { GlassLink, OpaquePill } from './glass/styles';
export { AuthHero } from './illustrations/auth-hero';
export { IllustrationError } from './illustrations/illustration-error';
export { IllustrationInboxClear } from './illustrations/illustration-inbox-clear';
export { IllustrationNoClients } from './illustrations/illustration-no-clients';
export { IllustrationNoMatches } from './illustrations/illustration-no-matches';
export { IllustrationNoPlan } from './illustrations/illustration-no-plan';
export { IllustrationNotFound } from './illustrations/illustration-not-found';
export type {
  AuthHeroProps,
  AuthHeroVariant,
  IllustrationProps,
  IllustrationSize,
} from './illustrations/types';

export {
  Adapt,
  AnimatePresence,
  Button,
  Input,
  Label,
  Popover,
  ScrollView,
  Separator,
  Sheet,
  Spinner,
  Switch,
  TamaguiProvider,
  TextArea,
  Theme,
  useMedia,
  useTheme,
  View,
  XStack,
  YStack,
} from 'tamagui';

// Glass Deck (ADR-0022): added beside Floodlight (ruling O210), nothing above reads these.
export { GLASS_DECK_COLORS } from './glass-deck/colors';
export type { GlassDeckColors } from './glass-deck/colors';
export { GLASS_DECK_SHADOWS, shadowsCss } from './glass-deck/shadows';
export {
  GD_GLASS_TUNING,
  GLASS_BLUR,
  GLASS_IOS_BLUR_INTENSITY,
  GLASS_LENS_FILL,
  GLASS_SOLID,
  GLASS_TINTS,
} from './glass-deck/tuning';
export { GLASS_DECK_STRENGTH, KIND_LIGHT_PCM } from './glass-deck/kind-lights';
export type { LightKind } from './glass-deck/kind-lights';
export type { GlassDeckMode } from './glass-deck/mode';
export { useGlassDeckMode } from './glass-deck/use-glass-deck-mode';
export { useGdColors } from './glass-deck/use-gd-colors';
export type { GdColors } from './glass-deck/use-gd-colors';
export { gdSvgPaint } from './glass-deck/gd-svg-paint';
export { useThemeColours } from './components/use-theme-colours';
export { gdVar } from './glass-deck/web-vars';
export { GlassDeckVarsStyle } from './glass-deck/glass-deck-recipe/glass-deck-vars-style';
export {
  GD_COMPACT_MIN_PX,
  GD_TYPE_ROLES,
  gdClippedLine,
  GD_TEXT_GROWTH,
  gdBreakpoint,
} from './glass-deck/type-roles';
export type { GdBreakpoint, GdTypeRole } from './glass-deck/type-roles';
export { gdSegmentLabelStyle, gdTextStyle } from './glass-deck/text-style';
export { GD_UNDERLINE, gdTextProps } from './glass-deck/gd-text-props';
export { gdFontFace } from './glass-deck/font-family';
export { GD_SPACE, GD_PHONE_GUTTER, GD_CARD_PADDING, GD_TOUCH_TARGET } from './glass-deck/spacing';
export { GD_RADIUS, GD_RADIUS_ROUND } from './glass-deck/radii';
export { GlassDeckSky } from './glass-deck/sky/sky';
export { GD_SKY_CLASS } from './glass-deck/sky/sky-web-css';
export { refreshSkyHour } from './glass-deck/sky/sky-hour-store';
export { glassDeckLook, glassDeckSpec } from './glass-deck/glass-spec';
export type { GlassDepth, GlassSpec } from './glass-deck/glass-spec';
export { GlassSurfaceBase } from './glass-deck/glass-surface-base/glass-surface-base';
export type { GlassSurfaceBaseProps } from './glass-deck/glass-surface-base/glass-surface-base-types';
export { GlassDeckRecipe } from './glass-deck/glass-deck-recipe/glass-deck-recipe';
export { GdIcon } from './glass-deck/gd-icon/gd-icon';
export { GdStatusDisc } from './glass-deck/gd-status-disc/gd-status-disc';
export { GD_FAILED, GD_UNSURE } from './glass-deck/gd-status-disc/gd-status-disc-props';
export type { GdStatus } from './glass-deck/gd-status-disc/gd-status-disc-props';
export { GD_ICON_USES } from './glass-deck/gd-icon/gd-icon-strokes';
export type { GdIconName } from './glass-deck/gd-icon/gd-icon-shapes';
export { GD_BEZIER, GD_MS, GD_SPRINGS, cssBezier, scaleMs } from './glass-deck/gd-motion';
export { gdSpringCurve, gdSpringEasing, sampleSpring } from './glass-deck/gd-spring-curve';
export { gdAnimate, resolveAnim } from './glass-deck/gd-anim';
export type { GdKeyframe } from './glass-deck/gd-anim';
export {
  GD_ICON_SWAP,
  GD_ICON_SWAP_POSE,
  gdIconSwapFrames,
} from './glass-deck/gd-icon/gd-icon-swap-spec';
export type { GdIconSwapRole } from './glass-deck/gd-icon/gd-icon-swap-spec';
export { useGdPress } from './glass-deck/use-gd-press';
export { GdRoll } from './glass-deck/gd-roll/gd-roll';
export { GdRollNative } from './glass-deck/gd-roll/gd-roll-native';
export type { GdRollNativeProps } from './glass-deck/gd-roll/gd-roll-native';
export { interpolateStops, segmentDurations } from './glass-deck/gd-keyframes';
export { GdFarPlate } from './glass-deck/gd-far-plate/gd-far-plate';
export { GdAvatarToken } from './glass-deck/gd-avatar-token/gd-avatar-token';
export type { GdAvatarTokenProps } from './glass-deck/gd-avatar-token/gd-avatar-token';
export { GdMoreToken } from './glass-deck/gd-more-token';
export { gdInitials, gdVisibleTokens } from './glass-deck/gd-avatar-token/gd-avatar-logic';
export type { GdTokenClient, GdTokenState } from './glass-deck/gd-avatar-token/gd-avatar-logic';
export { GdWeekRing } from './glass-deck/gd-week-ring/gd-week-ring';
export type { GdWeekRingProps } from './glass-deck/gd-week-ring/gd-week-ring-props';
export type { GdRingSize } from './glass-deck/gd-ring-maths';
export { gdRingDiameter, gdRingFigureText } from './glass-deck/gd-ring-maths';
export { insetRing } from './glass-deck/native-styles';
export { gdChartY } from './glass-deck/gd-chart-maths';
export { GdWeighInChart } from './glass-deck/gd-weigh-in-chart/gd-weigh-in-chart';
export type { GdWeighInChartProps } from './glass-deck/gd-weigh-in-chart/gd-weigh-in-chart';
export type { GdWeighIn, GdChartScale, GdChartUnits } from './glass-deck/gd-chart-maths';
export {
  gdChartModelMix,
  gdPacedChartModel,
  type GdChartDate,
  type GdChartModel,
  type GdPct,
} from './glass-deck/gd-chart-model';
export { GdListTray } from './glass-deck/gd-list-tray';
export { GdListRow } from './glass-deck/gd-list-row/gd-list-row';
// The Inbox's notice row (shared 9.28) is its own part on the same press and parts stylesheet.
export { useGdRow } from './glass-deck/use-gd-row';
export { GD_PARTS_STYLE_HREF, gdPartsWebCss } from './glass-deck/gd-parts-web-css';
export type { GdListRowProps } from './glass-deck/gd-list-row/gd-list-row-props';
export { GdFocusLens } from './glass-deck/gd-focus-lens/gd-focus-lens';
export { GdTooltip } from './glass-deck/gd-tooltip/gd-tooltip';
export { GD_TOOLTIP, type GdTooltipProps } from './glass-deck/gd-tooltip/gd-tooltip-props';
export { GdWaitingRow } from './glass-deck/gd-waiting-row/gd-waiting-row';
export {
  GD_LENS_OFF,
  GD_LIST,
  gdDrawnRows,
  gdLensOn,
  gdLensReduce,
  gdListWindow,
  gdRowHeight,
  gdRowOffset,
} from './glass-deck/gd-list-logic';
export type { GdListLayout, GdRowKind } from './glass-deck/gd-list-logic';
export {
  GD_BUTTON,
  GD_DOCK,
  GD_DOCK_BADGE,
  GD_EMPTY_NOTE,
  GD_ICON_BUTTON,
  GD_SEGMENTED,
  GD_SHELL,
  GD_SKELETON,
  gdDockBadge,
  gdDockBadgeRose,
  gdInboxName,
  gdContentStart,
  gdSidebarTogglePlace,
  GD_SIDEBAR_TOGGLE_TARGET,
  gdShellGutter,
} from './glass-deck/gd-controls-spec';
export {
  GD_SIDE_CLEAR,
  GD_SIDE_EASE,
  GD_SIDE_START,
  GD_SIDE_VAR_CSS,
  gdSideMoveCss,
  gdSideBrandStyle,
  gdSideTransition,
} from './glass-deck/gd-side-css';
export type { GdSegmentedSpec, GdSegmentedVariant } from './glass-deck/gd-controls-spec';
export {
  GD_SEARCH,
  gdChipSizing,
  gdPlateHeight,
  gdPlatePinned,
  gdPlateShadow,
  gdPlateShadowWith,
} from './glass-deck/gd-search-spec';
export { GD_SEARCH_STYLE_HREF, gdSearchWebCss } from './glass-deck/gd-search-web-css';
export {
  GD_SCRUB,
  gdScrubDragTop,
  gdScrubEnabled,
  gdScrubJumpTop,
  gdScrubOnThumb,
  gdScrubRow,
  gdScrubStrip,
  gdScrubThumbY,
  gdScrubTrack,
  gdScrubWord,
} from './glass-deck/gd-scrub-maths';
export { GD_SCRUB_STYLE_HREF, gdScrubWebCss } from './glass-deck/gd-scrub-web-css';
export type { GdScrubRange } from './glass-deck/gd-scrub-maths';
export {
  GD_SHEET,
  gdSheetLayout,
  gdSheetMotion,
  gdSheetPhoneBox,
  gdSheetWaits,
} from './glass-deck/gd-sheet-spec';
export type { GdSheetLayout } from './glass-deck/gd-sheet-spec';
export {
  GD_OPEN_MOVE,
  gdMoveBoxToInsets,
  gdMoveFrames,
  gdMoveLensHoldMs,
  gdMovePageBox,
} from './glass-deck/gd-open-move';
export type { GdInsets, GdMoveDirection, GdStage } from './glass-deck/gd-open-move';
export { activeKey, thumbPlace } from './glass-deck/gd-thumb-maths';
export type { ThumbBox, ThumbPlace } from './glass-deck/gd-thumb-maths';
export { GD_FORM, GD_REVEAL_EYE } from './glass-deck/gd-form-spec';
export { GD_LIGHT_SWEEP } from './glass-deck/gd-form-tokens';
export {
  gdCodeCells,
  gdCodeDigits,
  gdDigitDelays,
  gdErrorEdge,
  gdExchangeMoves,
  gdFieldA11y,
  gdGoCanPress,
  gdGoState,
  gdGoWords,
  gdPanelCarry,
  gdPanelResize,
  gdLine,
  gdRevealState,
  gdShakeFrames,
  GD_CHECK_D,
  GD_REVEAL_SHAPES,
} from './glass-deck/gd-form-logic';
export {
  gdErrorEdgeShadow,
  gdWellShadowCss,
  gdWellShadowNative,
  gdWellShadowWith,
} from './glass-deck/gd-form-look';
export { GD_FORM_STYLE_HREF, gdFormWebCss } from './glass-deck/gd-form-web-css';
export { GD_GLASS_CLASS, GD_GLASS_STYLE_HREF, glassDeckWebCss } from './glass-deck/glass-web-css';
export type { GdBox, GdCodeCell, GdGoPhase } from './glass-deck/gd-form-logic';
export { gdButtonLook } from './glass-deck/gd-button-look';
export type { GdButtonKind, GdButtonLook } from './glass-deck/gd-button-look';
export { gdDockEntranceFrom, gdDockPlace } from './glass-deck/gd-dock-place';
export type { GdDockPlace } from './glass-deck/gd-dock-place';
