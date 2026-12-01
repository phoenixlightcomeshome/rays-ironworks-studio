import {
  ChangeEvent,
  Dispatch,
  DragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Compass,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Flame,
  FolderOpen,
  Gauge,
  Grid2x2,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  Mail,
  MousePointer2,
  Move,
  Palette,
  Pause,
  Pencil,
  Play,
  Printer,
  RotateCcw,
  RotateCw,
  Ruler,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Video,
  VideoOff,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DRAWING_SPECS, DrawingTabSpec } from '../data/ironworksData';
import { TechnicalDrawings } from './TechnicalDrawings';
import {
  IronworksScene,
  PortalBackdropMode,
  PortalEnvPreset,
  SceneInteractionMode,
  UploadedPhoto3D,
} from '../three/IronworksScene';
import { PhotoDeskewWorkspace } from './PhotoDeskewWorkspace';
import { PortfolioPickerModal, PortfolioPickTarget } from './PortfolioPickerModal';
import {
  PortfolioPhotoEntry,
  getRayPortfolioCatalogData,
  loadPortfolioEntryAsDataUrl,
} from '../portfolio/portfolioCatalogBridge';
import {
  DrawToolType,
  SheetExtraModel,
  SubmittalDrawingSheet,
  computeEngineeringMetrics,
} from './SubmittalDrawingSheet';
import { SupportFocusMode, ToolingView } from './ToolingView';
import {
  DimensionTrustLevel,
  DrawingDescriptionSheet,
} from './DrawingDescriptionSheet';
import { FreehandDrawMenu, FreehandDrawTool } from './FreehandDrawMenu';
import { IsometricDrawingModal } from './IsometricDrawingModal';
import { PlasmaTechnicalDrawingSheet } from './PlasmaTechnicalDrawingSheet';
import { ShopMeasurementTools } from './ShopMeasurementTools';
import { SpinbuttonInput } from './SpinbuttonInput';
import {
  PlasmaPlateShape,
  PlasmaPlateShapeParams,
  PLASMA_PLATE_SHAPES,
  formatShapeDimensions,
  tracePlateCanvasPath,
} from '../cad/plateShapes';
import {
  PLASMA_PLACEHOLDER_MIN_WEB_IN,
  PlasmaCutAnalysis,
  PlasmaDrawStroke,
  PlasmaLetterStyle,
  analyzePlasmaDrawStrokes,
  analyzePlasmaImageElement,
  analyzePlasmaTypedText,
  detectEnclosedLetters,
} from '../utils/plasmaCutGeometry';
import { isHeicFile } from '../utils/photoDeskew';
import {
  PhotoDimension,
  formatPhotoDimensionLabel,
  getCachedPhotoRelief,
  getCalibrationSummaryText,
} from '../utils/photoRelief';

export type { UploadedPhoto3D };
import {
  CUSTOM_COLOR_SWATCHES,
  ConfiguratorState,
  DECOR_ITEMS,
  FINISHES,
  FinishType,
  FinialType,
  INFILL_PATTERNS,
  INITIAL_CONFIG,
  SAMPLE_GATE_CONFIG,
  InfillPatternType,
  LEAF_CATALOG,
  LeafOptionId,
  LeavesType,
  MATERIALS,
  MaterialType,
  PART_AREA_LABELS,
  PICKET_FORM_STYLES,
  PICKET_SIZES,
  PIECES,
  POST_CAPS_FINIALS,
  POST_STYLES,
  POWDERS,
  PartArea,
  PicketAccentType,
  PicketSizeId,
  PicketStyleType,
  PieceType,
  PostStyleType,
  PowderColorType,
  SCROLL_STYLES,
  ScrollStyleType,
  SignStroke,
  SizeModeType,
  TopRailType,
  describeConfig,
  dimsText,
  formatFeetInches,
  getActiveSupplierSpecs,
  getEffectivePicketSizeLabel,
  getPicketLayoutStats,
} from '../types/configurator';
import {
  FontOption,
  SIGN_FONT_LIBRARY,
  SUPPLIER_CATALOGS,
  SUPPLIER_ORDER,
  SupplierId,
  ensureGoogleFontLoaded,
} from '../data/suppliers';
import {
  buildDetailedCutList,
  drawBlueprint,
  drawFreeStrokesOverlay,
  drawIsometricBlueprint,
  drawMaterialCutListSchematic,
  drawTechnicalDrawing,
  getUploadedPhoto2DRect,
  hitTestBlueprintPicket,
} from '../utils/blueprintRenderer';
import {
  CutShareFormat,
  encodeCutShareUrl,
  generateCanvasPdfBlob,
  generateCutSpecPdf,
} from '../utils/cutShare';
import { generateCutDxf } from '../utils/dxfExporter';
import {
  processSignPictureFile,
  processUploadedStudioFile,
} from '../utils/sampleArtProcessor';

export type StudioTab =
  | '3d'
  | 'deskew'
  | 'submittal'
  | 'drawing-description'
  | 'tooling'
  | '2d'
  | 'sign'
  | 'technical'
  | 'isometric'
  | 'color'
  | 'pickets'
  | 'cutlist'
  | 'drawings';

interface DesignStudio3DProps {
  onUseInQuote: (payload: {
    quoteType: string;
    size: string;
    descriptionLine: string;
  }) => void;
  onSelectPieceForGuide?: (piece: PieceType) => void;
  initialCutShare?: {
    format: CutShareFormat;
    config: ConfiguratorState;
  } | null;
  config?: ConfiguratorState;
  onConfigChange?: Dispatch<SetStateAction<ConfiguratorState>>;
  activeStudioTab?: StudioTab;
  onStudioTabChange?: Dispatch<SetStateAction<StudioTab>>;
  uploadedPhoto?: UploadedPhoto3D | null;
  onUploadedPhotoChange?: Dispatch<SetStateAction<UploadedPhoto3D | null>>;
}
type ColorTarget = 'whole' | PartArea;

// Studio piece -> technical-drawing tab (same mapping App.tsx uses for
// the home-page drawings, so the studio and the home page agree).
const PIECE_TO_DRAWING_TAB: Record<PieceType, DrawingTabSpec['id']> = {
  gate: 'gate',
  railing: 'railing',
  'sculpture-base': 'sculpture',
  'sign-frame': 'sign',
  'patio-cover': 'patio',
};

const PIECE_ORDER: PieceType[] = [
  'gate',
  'railing',
  'sculpture-base',
  'sign-frame',
  'patio-cover',
];

const PART_AREAS: PartArea[] = [
  'posts',
  'rails',
  'pickets',
  'panels',
  'scrolls',
  'base',
  'finials',
];

const PICKET_STYLES: Array<{ id: string; label: string; desc: string }> = [
  { id: 'vertical', label: 'Vertical pickets', desc: 'Classic vertical bars' },
  { id: 'horizontal', label: 'Horizontal bars', desc: 'Modern horizontal slats' },
  { id: 'solid', label: 'Solid panel', desc: 'Privacy sheet infill' },
  { id: 'scroll', label: 'Scrollwork', desc: 'Hand-bent forged scrolls' },
];

const SIZE_MODES: Array<{ id: SizeModeType; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'custom', label: 'Custom' },
  { id: 'artistic', label: 'Artistic' },
];

export const PLASMA_THICKNESS_PRESETS: Array<{
  value: number;
  label: string;
  fraction: string;
  mm: string;
}> = [
  { value: 0.125, label: '1/8" (3.18 mm)', fraction: '1/8"', mm: '3.18 mm' },
  { value: 0.1875, label: '3/16" (4.76 mm)', fraction: '3/16"', mm: '4.76 mm' },
  { value: 0.25, label: '1/4" (6.35 mm)', fraction: '1/4"', mm: '6.35 mm' },
  { value: 0.375, label: '3/8" (9.53 mm)', fraction: '3/8"', mm: '9.53 mm' },
  { value: 0.5, label: '1/2" (12.70 mm)', fraction: '1/2"', mm: '12.70 mm' },
  { value: 0.75, label: '3/4" (19.05 mm)', fraction: '3/4"', mm: '19.05 mm' },
  { value: 1.0, label: '1" (25.40 mm)', fraction: '1"', mm: '25.40 mm' },
];

export const PLASMA_LETTER_STYLES: Array<{
  id: PlasmaLetterStyle;
  label: string;
  isPlasmaFriendly?: boolean;
}> = [
  {
    id: 'stencil',
    label: 'Stencil (Plasma-Friendly — bridged letter centers)',
    isPlasmaFriendly: true,
  },
  { id: 'block', label: 'Block' },
  { id: 'bold', label: 'Bold' },
  { id: 'serif', label: 'Serif' },
  { id: 'narrow', label: 'Narrow' },
  { id: 'script', label: 'Script' },
];

function smoothPlasmaPoints(
  pts: Array<[number, number]>,
  iterations = 1,
  isClosed = false,
): Array<[number, number]> {
  if (pts.length < 3) return pts;
  let curr = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Array<[number, number]> = [];
    const len = curr.length;
    if (!isClosed) next.push(curr[0]);
    const start = isClosed ? 0 : 1;
    const end = isClosed ? len : len - 1;
    for (let i = start; i < end; i++) {
      const p0 = curr[(i - 1 + len) % len];
      const p1 = curr[i];
      const p2 = curr[(i + 1) % len];
      next.push([
        p0[0] * 0.25 + p1[0] * 0.5 + p2[0] * 0.25,
        p0[1] * 0.25 + p1[1] * 0.5 + p2[0] * 0.25,
      ]);
    }
    if (!isClosed) next.push(curr[len - 1]);
    curr = next;
  }
  return curr;
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

// AeroForge-style stepper button: sits beside a parametric slider so a
// dimension can be nudged one step at a time, exactly like the AeroForge
// Engine Block sliders/steppers.
function StepperButton({
  label,
  symbol,
  onStep,
}: {
  label: string;
  symbol: string;
  onStep: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onStep}
      className="w-8 h-8 shrink-0 rounded border border-[#2a2a2e] bg-[#18181b] text-[#e8a317] text-lg font-bold leading-none cursor-pointer hover:border-[#c9883d]"
    >
      {symbol}
    </button>
  );
}

export function DesignStudio3D({
  onUseInQuote,
  onSelectPieceForGuide,
  initialCutShare = null,
  config: controlledConfig,
  onConfigChange,
  activeStudioTab,
  onStudioTabChange,
  uploadedPhoto: controlledUploadedPhoto,
  onUploadedPhotoChange,
}: DesignStudio3DProps) {
  const [internalConfig, setInternalConfig] = useState<ConfiguratorState>(
    () => initialCutShare?.config || INITIAL_CONFIG,
  );
  const config = controlledConfig ?? internalConfig;
  const rawSetConfig = onConfigChange ?? setInternalConfig;
  const setConfig = useCallback<Dispatch<SetStateAction<ConfiguratorState>>>(
    (action) => {
      rawSetConfig((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        if (next.hasPiece === undefined) {
          if (!prev.hasPiece) {
            const isViewOnly =
              next.turntable !== prev.turntable ||
              next.frozenView !== prev.frozenView ||
              next.simple !== prev.simple ||
              next.selectedPicketIndex !== prev.selectedPicketIndex;
            return {
              ...next,
              hasPiece: !isViewOnly,
            };
          }
          return { ...next, hasPiece: true };
        }
        return next;
      });
    },
    [rawSetConfig],
  );
  const [internalStudioTab, setInternalStudioTab] = useState<StudioTab>('3d');
  const studioTab = activeStudioTab ?? internalStudioTab;
  const setStudioTab = onStudioTabChange ?? setInternalStudioTab;

  // Technical-drawings tab inside the studio: follows the piece when the
  // piece changes, but the visitor can browse all five drawings freely
  // until then. (The home page keeps its own drawing tab in App.tsx.)
  const [studioDrawingTab, setStudioDrawingTab] =
    useState<DrawingTabSpec['id']>(PIECE_TO_DRAWING_TAB[config.piece]);
  useEffect(() => {
    setStudioDrawingTab(PIECE_TO_DRAWING_TAB[config.piece]);
  }, [config.piece]);
  const [internalUploadedPhoto, setInternalUploadedPhoto] =
    useState<UploadedPhoto3D | null>(null);
  const isPhotoControlled = onUploadedPhotoChange !== undefined;
  const uploadedPhoto = isPhotoControlled
    ? (controlledUploadedPhoto ?? null)
    : internalUploadedPhoto;
  const setUploadedPhoto = onUploadedPhotoChange ?? setInternalUploadedPhoto;
  const [isPhotoDragActive, setIsPhotoDragActive] = useState(false);
  const [photo2DMode, setPhoto2DMode] = useState<'add' | 'adjust' | 'calibrate'>('add');
  const [pendingDimStart, setPendingDimStart] = useState<[number, number] | null>(null);
  const [pendingCalStart, setPendingCalStart] = useState<[number, number] | null>(null);
  const [draftCalSpan, setDraftCalSpan] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [calLengthInput, setCalLengthInput] = useState('48');
  const [calUnitInput, setCalUnitInput] = useState<'in' | 'ft'>('in');
  const [calFeatureInput, setCalFeatureInput] = useState('');
  const [selectedPhotoDimId, setSelectedPhotoDimId] = useState<string | null>(null);
  const [photoReliefLoadVer, setPhotoReliefLoadVer] = useState(0);

  const [selectedColorTarget, setSelectedColorTarget] =
    useState<ColorTarget>('whole');
  const [gradientHue, setGradientHue] = useState(28);
  const [gradientSat, setGradientSat] = useState(62);
  const [gradientLight, setGradientLight] = useState(38);
  const [webglFailed, setWebglFailed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploadingSampleArt, setUploadingSampleArt] = useState(false);
  const [uploadingSignPic, setUploadingSignPic] = useState(false);
  // Fabrication upload: received-file size (for the confirmation card) and
  // what Ray should do with the file (flows into the quote description).
  const [sampleArtSize, setSampleArtSize] = useState<number | null>(null);
  const [fabIntent, setFabIntent] = useState<'print' | 'cut' | 'reference'>(
    'reference',
  );
  const [sharedBannerDismissed, setSharedBannerDismissed] = useState(false);

  // Send to Cut share link state
  const [shareFormat, setShareFormat] = useState<CutShareFormat>('dxf');
  const [shareUrl, setShareUrl] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  // Sign Frame drawing, font search & installed fonts state
  const [installedFonts, setInstalledFonts] = useState<FontOption[]>([]);
  const [localFontsChecked, setLocalFontsChecked] = useState(false);
  const [fontSearchQuery, setFontSearchQuery] = useState('');
  const [fontLoadVer, setFontLoadVer] = useState(0);
  const [activeStroke, setActiveStroke] = useState<SignStroke | null>(null);
  const [signImgLoadedVer, setSignImgLoadedVer] = useState(0);

  // Interactive Mode (Rotate / Select / Draw / Place Accents) & Free-Draw overlays
  const [interactionMode, setInteractionMode] =
    useState<SceneInteractionMode>('rotate');
  const [activeAccentTool, setActiveAccentTool] =
    useState<PicketAccentType>('knuckle');
  const [activeFreeStroke2D, setActiveFreeStroke2D] =
    useState<SignStroke | null>(null);
  const [activeFreeStroke3D, setActiveFreeStroke3D] =
    useState<SignStroke | null>(null);

  const [menusHidden, setMenusHidden] = useState(false);
  const [portfolioModalTarget, setPortfolioModalTarget] =
    useState<PortfolioPickTarget | null>(null);
  const [portfolioBusyId, setPortfolioBusyId] = useState<string | null>(null);

  // Live Portal controls: gate leaf swing, explode view, lighting, stage background, pier masks
  const [swingDeg, setSwingDeg] = useState(0);
  const [explodePct, setExplodePct] = useState(0);
  const [envPreset, setEnvPreset] = useState<PortalEnvPreset>('courtyard');
  const [horizonTiltDeg, setHorizonTiltDeg] = useState(0);
  const [shadowOpacity, setShadowOpacity] = useState(0.4);
  const [leftPierMaskPct, setLeftPierMaskPct] = useState(0);
  const [rightPierMaskPct, setRightPierMaskPct] = useState(0);
  const {
    portalBackgrounds,
    portalOptionalDiagrams,
    photos: allPortfolioPhotos,
  } = useMemo(() => getRayPortfolioCatalogData(), []);
  const [stageBackdropMode, setStageBackdropMode] = useState<
    'courtyard' | 'dark' | 'photo' | 'camera'
  >('courtyard');
  const [stageBackdropOrigin, setStageBackdropOrigin] = useState<
    'courtyard' | 'dark' | 'portfolio' | 'device-upload' | 'camera'
  >('courtyard');
  const [stageBackdropUrl, setStageBackdropUrl] = useState<string | null>(null);
  const [stageBackdropLabel, setStageBackdropLabel] = useState<string | null>(
    null,
  );
  const [deviceSlotBackdrop, setDeviceSlotBackdrop] = useState<{
    url: string;
    fileName: string;
  } | null>(null);
  const [stageBackdropDim, setStageBackdropDim] = useState(15);
  const [cameraError, setCameraError] = useState('');

  // Art-Insert Panel Portal controls (plasma cutout / relief plaque / decal face)
  const [artPortalEnabled, setArtPortalEnabled] = useState(false);
  const [artPortalImgUrl, setArtPortalImgUrl] = useState<string | null>(null);
  const [artPortalFileName, setArtPortalFileName] = useState<string | null>(
    null,
  );
  const [artPortalMode, setArtPortalMode] = useState<
    'plasma_cut' | 'relief' | 'decal'
  >('plasma_cut');
  const [artPortalThresh, setArtPortalThresh] = useState(130);
  const [artPortalInvert, setArtPortalInvert] = useState(false);
  const [artPortalScale, setArtPortalScale] = useState(1.0);
  const [artPortalRotDeg, setArtPortalRotDeg] = useState(0);
  const [artPortalOffX, setArtPortalOffX] = useState(0);
  const [artPortalOffY, setArtPortalOffY] = useState(0);
  const [artPortalThinWarn, setArtPortalThinWarn] = useState(false);
  const [artPortalCutPercent, setArtPortalCutPercent] = useState(0);

  // 3D Tape Measure readout
  const [measureInfo, setMeasureInfo] = useState<{
    feet: number;
    inches: number;
    mm: number;
    hasStartOnly?: boolean;
  } | null>(null);

  // Multi-Model Technical Submittal Sheet state
  const [sheetJobName, setSheetJobName] = useState(
    'Custom Architectural Gate & Portal',
  );
  const [sheetDrawingNo, setSheetDrawingNo] = useState('RAY-2026-001');
  const [sheetRevision, setSheetRevision] = useState('A');
  const [sheetExtraModels, setSheetExtraModels] = useState<SheetExtraModel[]>(
    [],
  );

  // Top-bar Tools drop-down menu & active tool panels (never resets workspace piece or backdrop)
  const [openToolDropdown, setOpenToolDropdown] = useState<
    'measure' | 'draw' | 'fabricate' | 'support' | null
  >(null);
  const toolsBarRef = useRef<HTMLDivElement | null>(null);
  const [activeMeasureTool, setActiveMeasureTool] = useState<
    'tape' | 'calipers' | 'angle' | 'level' | null
  >(null);
  const [activeDrawTool, setActiveDrawTool] = useState<DrawToolType | null>(null);
  const [activeFabricateTool, setActiveFabricateTool] = useState<
    'plasma-cut' | 'weld' | 'grind' | 'drill' | null
  >(null);
  const [supportFocusMode, setSupportFocusMode] =
    useState<SupportFocusMode>('tooling');

  // Measure & Fabricate helper readouts
  const [caliperSampleIn, setCaliperSampleIn] = useState(0.1875);
  const [angleFinderDeg, setAngleFinderDeg] = useState(45);
  const [weldProcess, setWeldProcess] = useState<
    'MIG' | 'TIG-Alum' | 'TIG-Steel' | 'Stick'
  >('MIG');
  const [grindGrit, setGrindGrit] = useState<
    '40-flap' | '60-flap' | '80-flap' | '120-finish'
  >('60-flap');
  const [drillDiaIn, setDrillDiaIn] = useState(0.375);
  const [drillSfm, setDrillSfm] = useState(70);

  // Plasma Cut 3D Extruded Steel Plate Tool state
  const [plasmaCutEnabled, setPlasmaCutEnabled] = useState(false);
  const [plasmaInputSource, setPlasmaInputSource] = useState<'type' | 'upload' | 'draw'>('type');
  const [plasmaText, setPlasmaText] = useState('RAY');
  const [plasmaLetterStyle, setPlasmaLetterStyle] =
    useState<PlasmaLetterStyle>('stencil');
  const [plasmaLetterHeightIn, setPlasmaLetterHeightIn] = useState(7.5);
  const [plasmaPlateWIn, setPlasmaPlateWIn] = useState(24);
  const [plasmaPlateHIn, setPlasmaPlateHIn] = useState(12);
  const [plasmaPlateThicknessIn, setPlasmaPlateThicknessIn] = useState(0.1875);
  const [plasmaPlateShape, setPlasmaPlateShape] = useState<PlasmaPlateShape>('rectangle');
  const [plasmaPlateArchHeightIn, setPlasmaPlateArchHeightIn] = useState(4);
  const [plasmaPlateCornerRadiusIn, setPlasmaPlateCornerRadiusIn] = useState(0.5);

  const plasmaPlateShapeParams: PlasmaPlateShapeParams = useMemo(() => ({
    shape: plasmaPlateShape,
    widthIn: plasmaPlateWIn,
    heightIn: plasmaPlateHIn,
    archHeightIn: plasmaPlateArchHeightIn,
    cornerRadiusIn: plasmaPlateCornerRadiusIn,
    radiusIn: plasmaPlateShape === 'circle' ? +(plasmaPlateWIn / 2).toFixed(2) : undefined,
  }), [plasmaPlateShape, plasmaPlateWIn, plasmaPlateHIn, plasmaPlateArchHeightIn, plasmaPlateCornerRadiusIn]);

  const [plasmaPlacement, setPlasmaPlacement] = useState<'front' | 'standalone'>('front');
  const [plasmaUploadUrl, setPlasmaUploadUrl] = useState<string | null>(null);
  const [plasmaUploadLabel, setPlasmaUploadLabel] = useState<string>('');
  const [plasmaThresh, setPlasmaThresh] = useState(130);
  const [plasmaInvert, setPlasmaInvert] = useState(false);
  const [plasmaBridgeIslands, setPlasmaBridgeIslands] = useState(true);
  const [plasmaAnalysis, setPlasmaAnalysis] = useState<PlasmaCutAnalysis | null>(null);
  const [plasmaUploadNotice, setPlasmaUploadNotice] = useState('');
  const [drawingDescTrust, setDrawingDescTrust] =
    useState<DimensionTrustLevel>('ASSUMED');
  const plasmaUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Freehand Draw state for Plasma Cut
  const [plasmaDrawStrokes, setPlasmaDrawStrokes] = useState<PlasmaDrawStroke[]>([]);
  const [plasmaDrawActiveStroke, setPlasmaDrawActiveStroke] =
    useState<PlasmaDrawStroke | null>(null);
  const [plasmaDrawTool, setPlasmaDrawTool] = useState<FreehandDrawTool>('pen');
  const [plasmaDrawRedoStack, setPlasmaDrawRedoStack] = useState<PlasmaDrawStroke[][]>([]);
  const [plasmaDrawStartPoint, setPlasmaDrawStartPoint] = useState<[number, number] | null>(null);
  const [plasmaDrawWidthIn, setPlasmaDrawWidthIn] = useState<number>(0.25);
  const [plasmaDrawFillClosed, setPlasmaDrawFillClosed] = useState<boolean>(true);
  const [plasmaDrawBridgeIslands, setPlasmaDrawBridgeIslands] = useState<boolean>(true);
  const plasmaDrawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Plasma Technical Drawing Sheet & Isometric View Modals
  const [showPlasmaTechSheet, setShowPlasmaTechSheet] = useState(false);
  const [showStudioIsoModal, setShowStudioIsoModal] = useState(false);
  const [studioIsoModalTarget, setStudioIsoModalTarget] = useState<'piece' | 'plasma'>('piece');

  // Freehand Draw state for 2D Blueprint Annotations
  const [blueprintDrawTool, setBlueprintDrawTool] = useState<FreehandDrawTool>('pen');
  const [blueprintDrawRedoStack, setBlueprintDrawRedoStack] = useState<ConfiguratorState['freeDrawStrokes2D'][]>([]);
  const [blueprintDrawStartPoint, setBlueprintDrawStartPoint] = useState<[number, number] | null>(null);

  const [status, setStatus] = useState<{
    text: string;
    kind: '' | 'ok' | 'warn';
  }>({ text: '', kind: '' });

  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3dDrawRef = useRef<HTMLCanvasElement | null>(null);
  const blueprintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas2dTapRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const photoDragRef = useRef<{
    kind: 'p1' | 'p2' | 'move';
    dimId: string;
    startNorm: [number, number];
    orig: PhotoDimension;
  } | null>(null);
  const techCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cutListCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const signDrawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const signImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sceneRef = useRef<IronworksScene | null>(null);
  const skipInitialUpdateRef = useRef(true);
  const sampleArtInputRef = useRef<HTMLInputElement | null>(null);
  const section3UploadRef = useRef<HTMLInputElement | null>(null);
  const signPictureInputRef = useRef<HTMLInputElement | null>(null);
  const photo3dInputRef = useRef<HTMLInputElement | null>(null);
  const stagePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const stageVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const artPortalInputRef = useRef<HTMLInputElement | null>(null);
  const artPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const is2DView = studioTab === '2d';
  const isTechView = studioTab === 'technical';
  const isIsoView = studioTab === 'isometric';
  const isCutListView = studioTab === 'cutlist';
  const isDeskewView = studioTab === 'deskew';
  const isSubmittalView = studioTab === 'submittal';
  const isDrawingDescriptionView = studioTab === 'drawing-description';
  const isToolingView = studioTab === 'tooling';
  const is3DViewportActive =
    !is2DView &&
    !isTechView &&
    !isIsoView &&
    !isCutListView &&
    !isDeskewView &&
    !isSubmittalView &&
    !isDrawingDescriptionView &&
    !isToolingView;
  const detailedCutList = useMemo(
    () =>
      buildDetailedCutList(
        config,
        plasmaCutEnabled && plasmaAnalysis
          ? {
              enabled: true,
              widthIn: plasmaAnalysis.plateWidthIn,
              heightIn: plasmaAnalysis.plateHeightIn,
              thicknessIn: plasmaAnalysis.plateThicknessIn,
              label: plasmaAnalysis.label,
              islandCount: plasmaAnalysis.islandCount,
              thinWebCount: plasmaAnalysis.thinWebCount,
              shape: plasmaPlateShape,
            }
          : null,
      ),
    [config, plasmaCutEnabled, plasmaAnalysis, plasmaPlateShape],
  );
  const engMetrics = useMemo(() => computeEngineeringMetrics(config), [config]);

  const allSignFonts = useMemo(() => {
    return [...SIGN_FONT_LIBRARY, ...installedFonts];
  }, [installedFonts]);

  const filteredSignFonts = useMemo(() => {
    const q = fontSearchQuery.trim().toLowerCase();
    if (!q) return allSignFonts;
    return allSignFonts.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.family.toLowerCase().includes(q),
    );
  }, [allSignFonts, fontSearchQuery]);

  const isControlled = controlledConfig !== undefined;

  // Apply late-arriving initialCutShare from async hash decode (when uncontrolled)
  useEffect(() => {
    if (initialCutShare) {
      if (!isControlled) {
        setInternalConfig(initialCutShare.config);
      }
      setShareFormat(initialCutShare.format);
      setSharedBannerDismissed(false);
      onSelectPieceForGuide?.(initialCutShare.config.piece);
    }
  }, [initialCutShare, onSelectPieceForGuide, isControlled]);

  // Initialize Three.js scene once on mount
  useEffect(() => {
    const canvas = canvas3dRef.current;
    if (!canvas) return;

    const initCfg = controlledConfig || initialCutShare?.config || INITIAL_CONFIG;
    let instance: IronworksScene | null = null;
    try {
      instance = new IronworksScene(canvas, initCfg, {
        onContextLost: () => {
          setStatus({
            text: '3D graphics context paused — switch to 2D Blueprint or reload if it does not resume.',
            kind: 'warn',
          });
        },
        onContextRestored: () => {
          setStatus({ text: '', kind: '' });
        },
        onSelectPart: (area) => {
          setSelectedColorTarget(area);
          setStatus({
            text: `Selected "${PART_AREA_LABELS[area]}" on the 3D model — tap any color swatch or gradient point to color only this area.`,
            kind: 'ok',
          });
        },
        onSelectPicket: (picketIndex) => {
          // Selecting a picket NEVER alters frozenView, turntable, or camera
          setConfig((prev) => ({
            ...prev,
            selectedPicketIndex: picketIndex,
          }));
          setStatus({
            text: `Selected Picket #${picketIndex + 1} — tap Knuckle, Emblem, or Leaf to attach an accent (view stays locked).`,
            kind: 'ok',
          });
        },
        onPhotoLoadError: (message) => {
          setStatus({ text: message, kind: 'warn' });
        },
        onMeasureUpdate: (info) => {
          setMeasureInfo(info);
        },
      });
      sceneRef.current = instance;
      instance.setInteractionMode(interactionMode);
      if (uploadedPhoto) {
        instance.setUploadedPhoto(uploadedPhoto);
      }
    } catch {
      setWebglFailed(true);
    }

    const handleResize = () => instance?.resize(true);
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => instance?.resize(true))
        : null;
    resizeObs?.observe(canvas);

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObs?.disconnect();
      instance?.dispose();
      sceneRef.current = null;
      skipInitialUpdateRef.current = true;
    };
  }, []);

  // Sync uploadedPhoto to Three.js scene & propagate deskewed output back into Blank Insert Slot when active
  useEffect(() => {
    sceneRef.current?.setUploadedPhoto(uploadedPhoto);
    if (
      uploadedPhoto &&
      deviceSlotBackdrop &&
      uploadedPhoto.fileName === deviceSlotBackdrop.fileName &&
      uploadedPhoto.dataUrl !== deviceSlotBackdrop.url
    ) {
      setDeviceSlotBackdrop({
        url: uploadedPhoto.dataUrl,
        fileName: uploadedPhoto.fileName,
      });
      if (
        stageBackdropOrigin === 'device-upload' &&
        stageBackdropMode === 'photo'
      ) {
        setStageBackdropUrl(uploadedPhoto.dataUrl);
      }
    }
  }, [
    uploadedPhoto,
    deviceSlotBackdrop,
    stageBackdropOrigin,
    stageBackdropMode,
  ]);

  // Clear pending dimension/calibration taps when photo changes or is removed
  useEffect(() => {
    setPendingDimStart(null);
    setPendingCalStart(null);
    setDraftCalSpan(null);
    setSelectedPhotoDimId(null);
    photoDragRef.current = null;
  }, [uploadedPhoto?.dataUrl]);

  // Sync interactionMode to Three.js scene without changing freeze/camera
  useEffect(() => {
    sceneRef.current?.setInteractionMode(interactionMode);
  }, [interactionMode]);

  // Keyboard shortcut 'H' to Hide/Show menus (AeroForge pattern; never intercepts typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'h' && e.key !== 'H') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setMenusHidden((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Re-fit WebGL viewport smoothly when menus retract or expand
  useEffect(() => {
    const t = window.setTimeout(() => {
      sceneRef.current?.resize(true);
    }, 240);
    return () => window.clearTimeout(t);
  }, [menusHidden]);

  // Close Tools dropdown menus on outside click or Escape
  useEffect(() => {
    if (!openToolDropdown) return;
    const onPointerDown = (e: PointerEvent) => {
      if (toolsBarRef.current && !toolsBarRef.current.contains(e.target as Node)) {
        setOpenToolDropdown(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenToolDropdown(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openToolDropdown]);

  // Compute & push 3D Extruded Steel Plasma Cutout Plate without touching active model or camera
  useEffect(() => {
    if (!plasmaCutEnabled) {
      sceneRef.current?.setPlasmaCutoutPlate(null);
      return;
    }
    if (plasmaInputSource === 'type') {
      const next = analyzePlasmaTypedText({
        text: plasmaText,
        letterStyle: plasmaLetterStyle,
        letterHeightIn: plasmaLetterHeightIn,
        plateWidthIn: plasmaPlateWIn,
        plateHeightIn: plasmaPlateHIn,
        plateThicknessIn: plasmaPlateThicknessIn,
      });
      setPlasmaAnalysis(next);
      sceneRef.current?.setPlasmaCutoutPlate({
        enabled: true,
        widthIn: next.plateWidthIn,
        heightIn: next.plateHeightIn,
        thicknessIn: next.plateThicknessIn,
        shape: plasmaPlateShape,
        shapeParams: plasmaPlateShapeParams,
        loopsNorm: next.loopsNorm,
        placement: plasmaPlacement,
      });
      return;
    }

    if (plasmaInputSource === 'draw') {
      const next = analyzePlasmaDrawStrokes({
        strokes: plasmaDrawStrokes,
        plateWidthIn: plasmaPlateWIn,
        plateHeightIn: plasmaPlateHIn,
        plateThicknessIn: plasmaPlateThicknessIn,
        bridgeIslands: plasmaDrawBridgeIslands,
      });
      setPlasmaAnalysis(next);
      sceneRef.current?.setPlasmaCutoutPlate({
        enabled: true,
        widthIn: next.plateWidthIn,
        heightIn: next.plateHeightIn,
        thicknessIn: next.plateThicknessIn,
        shape: plasmaPlateShape,
        shapeParams: plasmaPlateShapeParams,
        loopsNorm: next.loopsNorm,
        placement: plasmaPlacement,
      });
      return;
    }

    if (!plasmaUploadUrl) {
      setPlasmaAnalysis(null);
      sceneRef.current?.setPlasmaCutoutPlate(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const next = analyzePlasmaImageElement({
        img,
        label: plasmaUploadLabel || 'Uploaded Cutout',
        threshold: plasmaThresh,
        invert: plasmaInvert,
        bridgeIslands: plasmaBridgeIslands,
        plateWidthIn: plasmaPlateWIn,
        plateHeightIn: plasmaPlateHIn,
        plateThicknessIn: plasmaPlateThicknessIn,
      });
      setPlasmaAnalysis(next);
      sceneRef.current?.setPlasmaCutoutPlate({
        enabled: true,
        widthIn: next.plateWidthIn,
        heightIn: next.plateHeightIn,
        thicknessIn: next.plateThicknessIn,
        shape: plasmaPlateShape,
        shapeParams: plasmaPlateShapeParams,
        loopsNorm: next.loopsNorm,
        placement: plasmaPlacement,
      });
    };
    img.src = plasmaUploadUrl;
    return () => {
      cancelled = true;
    };
  }, [
    plasmaCutEnabled,
    plasmaInputSource,
    plasmaText,
    plasmaLetterStyle,
    plasmaLetterHeightIn,
    plasmaPlateWIn,
    plasmaPlateHIn,
    plasmaPlateThicknessIn,
    plasmaPlateShape,
    plasmaPlateShapeParams,
    plasmaPlacement,
    plasmaUploadUrl,
    plasmaUploadLabel,
    plasmaThresh,
    plasmaInvert,
    plasmaBridgeIslands,
    plasmaDrawStrokes,
    plasmaDrawBridgeIslands,
  ]);

  // Sync Live Portal options (swing test, explode view, stage backdrop, shadow, tilt, lighting)
  useEffect(() => {
    const backdropMode: PortalBackdropMode =
      stageBackdropMode === 'photo' || stageBackdropMode === 'camera'
        ? 'transparent'
        : stageBackdropMode === 'dark'
          ? 'dark'
          : 'courtyard';
    sceneRef.current?.setPortalOptions({
      backdropMode,
      shadowOpacity,
      swingDeg,
      explodePct,
      horizonTiltDeg,
      envPreset,
    });
  }, [
    stageBackdropMode,
    shadowOpacity,
    swingDeg,
    explodePct,
    horizonTiltDeg,
    envPreset,
  ]);

  // Process Art-Insert panel thresholded plasma cutout canvas and push to 3D scene
  useEffect(() => {
    if (!artPortalEnabled || !artPortalImgUrl) {
      sceneRef.current?.setPortalArtOverlay(null);
      setArtPortalThinWarn(false);
      setArtPortalCutPercent(0);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const size = 256;
      const tmp = document.createElement('canvas');
      tmp.width = size;
      tmp.height = size;
      const ctx = tmp.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2 + artPortalOffX * 1.2, size / 2 - artPortalOffY * 1.2);
      ctx.rotate((artPortalRotDeg * Math.PI) / 180);
      const iw = Math.max(1, img.naturalWidth || img.width);
      const ih = Math.max(1, img.naturalHeight || img.height);
      const s = Math.min((size * 0.9) / iw, (size * 0.9) / ih) * artPortalScale;
      ctx.drawImage(img, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
      ctx.restore();

      const outCanvas = document.createElement('canvas');
      outCanvas.width = size;
      outCanvas.height = size;
      const octx = outCanvas.getContext('2d');
      if (!octx) return;

      if (artPortalMode === 'decal') {
        octx.drawImage(tmp, 0, 0);
        setArtPortalThinWarn(false);
        setArtPortalCutPercent(0);
      } else {
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        let cutCount = 0;
        let borderMetal = 0;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          let isCut = lum < artPortalThresh;
          if (artPortalInvert) isCut = !isCut;
          if (isCut) {
            cutCount++;
            if (artPortalMode === 'plasma_cut') {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
              d[i + 3] = 0;
            } else {
              // raised relief emboss contrast
              d[i] = 205;
              d[i + 1] = 178;
              d[i + 2] = 135;
              d[i + 3] = 255;
            }
          } else {
            if (artPortalMode === 'plasma_cut') {
              d[i] = 56;
              d[i + 1] = 52;
              d[i + 2] = 48;
              d[i + 3] = 255;
            } else {
              d[i] = 44;
              d[i + 1] = 42;
              d[i + 2] = 40;
              d[i + 3] = 255;
            }
            const px = (i / 4) % size;
            const py = Math.floor(i / 4 / size);
            if (px < 12 || px > size - 12 || py < 12 || py > size - 12) {
              borderMetal++;
            }
          }
        }
        octx.putImageData(imgData, 0, 0);
        const pct = Math.round((cutCount / (size * size)) * 100);
        setArtPortalCutPercent(pct);
        setArtPortalThinWarn(
          artPortalMode === 'plasma_cut' &&
            (pct > 70 || borderMetal < size * 18),
        );
      }

      if (artPreviewCanvasRef.current) {
        const pctx = artPreviewCanvasRef.current.getContext('2d');
        if (pctx) {
          pctx.clearRect(0, 0, artPreviewCanvasRef.current.width, artPreviewCanvasRef.current.height);
          pctx.drawImage(
            outCanvas,
            0,
            0,
            artPreviewCanvasRef.current.width,
            artPreviewCanvasRef.current.height,
          );
        }
      }

      sceneRef.current?.setPortalArtOverlay({
        active: true,
        mode: artPortalMode,
        canvas: outCanvas,
        scale: artPortalScale,
      });
    };
    img.src = artPortalImgUrl;
    return () => {
      cancelled = true;
    };
  }, [
    artPortalEnabled,
    artPortalImgUrl,
    artPortalMode,
    artPortalThresh,
    artPortalInvert,
    artPortalScale,
    artPortalRotDeg,
    artPortalOffX,
    artPortalOffY,
  ]);

  // Stop live camera stream on unmount or exit from camera mode
  useEffect(() => {
    if (stageBackdropMode !== 'camera' && cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
    };
  }, [stageBackdropMode]);

  // Ensure selected Google Font finishes loading and refresh 3D/2D canvases
  useEffect(() => {
    ensureGoogleFontLoaded(config.signFont, () => {
      setFontLoadVer((v) => v + 1);
      sceneRef.current?.refreshSignFonts();
    });
  }, [config.signFont]);

  // Update Three.js scene when config changes
  useEffect(() => {
    if (skipInitialUpdateRef.current) {
      skipInitialUpdateRef.current = false;
      return;
    }
    sceneRef.current?.update(config);
  }, [config]);

  const photoReliefEntry = useMemo(() => {
    if (!uploadedPhoto) return null;
    return getCachedPhotoRelief(uploadedPhoto.dataUrl, () =>
      setPhotoReliefLoadVer((v) => v + 1),
    );
  }, [uploadedPhoto?.dataUrl, photoReliefLoadVer]);

  // Redraw 2D blueprint whenever config, view mode, uploadedPhoto, or active 2D freehand stroke changes
  useEffect(() => {
    if (is2DView && blueprintCanvasRef.current) {
      const mergedConfig = activeFreeStroke2D
        ? {
            ...config,
            freeDrawStrokes2D: [
              ...config.freeDrawStrokes2D,
              activeFreeStroke2D,
            ],
          }
        : config;
      drawBlueprint(
        blueprintCanvasRef.current,
        mergedConfig,
        uploadedPhoto,
        {
          pendingStart: pendingDimStart,
          pendingCalStart,
          mode: photo2DMode,
          selectedDimId: selectedPhotoDimId,
          onPhotoLoaded: () => setPhotoReliefLoadVer((v) => v + 1),
        },
        plasmaCutEnabled
          ? {
              enabled: true,
              widthIn: plasmaPlateWIn,
              heightIn: plasmaPlateHIn,
              thicknessIn: plasmaPlateThicknessIn,
              shape: plasmaPlateShape,
              shapeParams: plasmaPlateShapeParams,
              loopsNorm: plasmaAnalysis?.loopsNorm || [],
              label: plasmaAnalysis?.label,
              islandCount: plasmaAnalysis?.islandCount || 0,
              thinWebCount: plasmaAnalysis?.thinWebCount || 0,
            }
          : null,
      );
    }
  }, [
    config,
    is2DView,
    activeFreeStroke2D,
    fontLoadVer,
    uploadedPhoto,
    pendingDimStart,
    pendingCalStart,
    photo2DMode,
    selectedPhotoDimId,
    photoReliefLoadVer,
    plasmaCutEnabled,
    plasmaPlateWIn,
    plasmaPlateHIn,
    plasmaPlateThicknessIn,
    plasmaPlateShape,
    plasmaPlateShapeParams,
    plasmaAnalysis,
  ]);

  // Redraw Dedicated Technical Drawing sheet when active or config changes
  useEffect(() => {
    if (isTechView && techCanvasRef.current) {
      drawTechnicalDrawing(techCanvasRef.current, config);
    }
  }, [config, isTechView, fontLoadVer]);

  // Redraw Dedicated Isometric Blueprint View sheet when active, config, or uploadedPhoto changes
  useEffect(() => {
    if (isIsoView && isoCanvasRef.current) {
      drawIsometricBlueprint(
        isoCanvasRef.current,
        config,
        uploadedPhoto,
        () => setPhotoReliefLoadVer((v) => v + 1),
      );
    }
  }, [config, isIsoView, fontLoadVer, uploadedPhoto, photoReliefLoadVer]);

  // Redraw Material Cut List & Assembly Schematic canvas when active or config changes
  useEffect(() => {
    if (isCutListView && cutListCanvasRef.current) {
      drawMaterialCutListSchematic(cutListCanvasRef.current, config);
    }
  }, [config, isCutListView, fontLoadVer]);

  // Redraw 3D freehand drawing overlay canvas cleanly at CSS pixel resolution
  useEffect(() => {
    const overlay = canvas3dDrawRef.current;
    if (!overlay || !is3DViewportActive) return;
    const rect = overlay.getBoundingClientRect();
    const targetW = Math.max(300, Math.round(rect.width || 680));
    const targetH = Math.max(240, Math.round(rect.height || 460));
    if (overlay.width !== targetW || overlay.height !== targetH) {
      overlay.width = targetW;
      overlay.height = targetH;
    }
    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    const strokes = activeFreeStroke3D
      ? [...config.freeDrawStrokes3D, activeFreeStroke3D]
      : config.freeDrawStrokes3D;
    drawFreeStrokesOverlay(ctx, strokes, overlay.width, overlay.height);
  }, [
    config.freeDrawStrokes3D,
    activeFreeStroke3D,
    is3DViewportActive,
    config.piece,
  ]);

  // Redraw interactive Sign Lettering freehand drawing pad when sign settings change
  useEffect(() => {
    if (studioTab !== 'sign' && config.piece !== 'sign-frame' && !config.showSign)
      return;
    const pad = signDrawCanvasRef.current;
    if (!pad) return;
    const ctx = pad.getContext('2d');
    if (!ctx) return;

    const W = pad.width;
    const H = pad.height;
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c9883d';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, W - 12, H - 12);

    if (config.signPicture?.previewUrl) {
      const url = config.signPicture.previewUrl;
      let img = signImgCacheRef.current.get(url);
      if (!img) {
        img = new Image();
        img.onload = () => setSignImgLoadedVer((v) => v + 1);
        img.src = url;
        signImgCacheRef.current.set(url, img);
      }
      if (img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const drawH = Math.max(
          20,
          Math.min(H * 0.9, config.signPicture.scale * H),
        );
        const drawW = drawH * aspect;
        ctx.drawImage(
          img,
          config.signPicture.x * W - drawW / 2,
          config.signPicture.y * H - drawH / 2,
          drawW,
          drawH,
        );
      }
    }

    if (config.signLetteringMode !== 'hand-drawn') {
      const txt = config.signText.trim();
      if (txt) {
        const px = Math.round(
          Math.max(12, Math.min(64, config.signFontSize * 0.72)),
        );
        ctx.fillStyle = config.signTextColor || '#f2efe8';
        ctx.font = `700 ${px}px ${config.signFont || "'Oswald', sans-serif"}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = txt.split(/\r?\n/).slice(0, 3);
        const baseCenterY = config.signPicture?.previewUrl
          ? H * 0.72
          : H * 0.5;
        const lineH = px * 1.15;
        const startY = baseCenterY - ((lines.length - 1) * lineH) / 2;
        lines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, startY + idx * lineH, W - 30);
        });
      }
    }

    const strokesToDraw = activeStroke
      ? [...config.signStrokes, activeStroke]
      : config.signStrokes;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokesToDraw.forEach((s) => {
      if (!s.points.length) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      s.points.forEach(([nx, ny], idx) => {
        if (idx === 0) ctx.moveTo(nx * W, ny * H);
        else ctx.lineTo(nx * W, ny * H);
      });
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0][0] * W + 0.5, s.points[0][1] * H + 0.5);
      }
      ctx.stroke();
    });
  }, [
    studioTab,
    config.piece,
    config.showSign,
    config.signLetteringMode,
    config.signText,
    config.signFont,
    config.signFontSize,
    config.signTextColor,
    config.signStrokes,
    config.signPicture,
    activeStroke,
    signImgLoadedVer,
    fontLoadVer,
  ]);

  // Render 2D Freehand Draw canvas for Plasma Cut Steel Plate
  useEffect(() => {
    const pad = plasmaDrawCanvasRef.current;
    if (!pad) return;
    const ctx = pad.getContext('2d');
    if (!ctx) return;

    const W = pad.width;
    const H = pad.height;

    // Dark brushed steel plate background
    ctx.fillStyle = '#18191d';
    ctx.fillRect(0, 0, W, H);

    // Subtle plate grid divisions
    ctx.strokeStyle = '#27292f';
    ctx.lineWidth = 1;
    const gridCols = Math.max(4, Math.round(plasmaPlateWIn / 3));
    const gridRows = Math.max(3, Math.round(plasmaPlateHIn / 3));
    for (let c = 1; c < gridCols; c++) {
      const gx = (c * W) / gridCols;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let r = 1; r < gridRows; r++) {
      const gy = (r * H) / gridRows;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Plate edge margin guide (safe kerf margin)
    ctx.strokeStyle = '#44464f';
    ctx.setLineDash([3, 3]);
    const marginPxX = Math.round(W * 0.03);
    const marginPxY = Math.round(H * 0.04);
    ctx.strokeRect(marginPxX, marginPxY, W - marginPxX * 2, H - marginPxY * 2);
    ctx.setLineDash([]);

    // Draw all committed strokes + active stroke
    const allStrokes = plasmaDrawActiveStroke
      ? [...plasmaDrawStrokes, plasmaDrawActiveStroke]
      : plasmaDrawStrokes;

    allStrokes.forEach((s) => {
      if (!s.points || s.points.length === 0) return;
      const isErase = Boolean(s.isErase);
      const linePx = Math.max(
        3,
        Math.round((s.widthNorm || 0.035) * Math.min(W, H)),
      );
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = linePx;

      if (isErase) {
        ctx.strokeStyle = '#18191d';
        ctx.fillStyle = '#18191d';
      } else {
        ctx.strokeStyle = '#f59e0b';
        ctx.fillStyle = s.fill && s.isClosed ? 'rgba(245, 158, 11, 0.42)' : '#f59e0b';
      }

      if (s.points.length === 1) {
        const [nx, ny] = s.points[0];
        ctx.beginPath();
        ctx.arc(nx * W, ny * H, linePx / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        s.points.forEach(([nx, ny], idx) => {
          const gx = nx * W;
          const gy = ny * H;
          if (idx === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        });
        if (s.isClosed) {
          ctx.closePath();
          if (s.fill && !isErase) {
            ctx.fill();
          }
        }
        ctx.stroke();
      }
    });

    // Plate gold border
    ctx.strokeStyle = '#c9883d';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
  }, [
    plasmaDrawStrokes,
    plasmaDrawActiveStroke,
    plasmaPlateWIn,
    plasmaPlateHIn,
    plasmaInputSource,
    activeFabricateTool,
  ]);

  // Trigger resize and render when switching back to 3D viewport
  useEffect(() => {
    if (is3DViewportActive) {
      requestAnimationFrame(() => sceneRef.current?.resize(true));
    }
  }, [is3DViewportActive]);

  const pieceSpec = PIECES[config.piece];
  const isGateOrRailing =
    config.piece === 'gate' || config.piece === 'railing';
  const supportsPickets = isGateOrRailing && config.style !== 'solid';
  const picketStats = useMemo(() => getPicketLayoutStats(config), [config]);
  const hasAnyAreaColors = Object.keys(config.areaColors).length > 0;
  const activeSupplierSpecs = getActiveSupplierSpecs(config);
  const kingLeaves = useMemo(
    () => LEAF_CATALOG.filter((l) => l.catalog === 'King Architectural'),
    [],
  );
  const imsLeaves = useMemo(
    () =>
      LEAF_CATALOG.filter((l) => l.catalog === 'IMS (Industrial Metal Supply)'),
    [],
  );

  const activeTargetHex =
    selectedColorTarget === 'whole'
      ? config.customColor || FINISHES[config.finish].swatch
      : config.areaColors[selectedColorTarget] ||
        config.customColor ||
        FINISHES[config.finish].swatch;

  const handlePieceChange = (piece: PieceType) => {
    const spec = PIECES[piece];
    setConfig((prev) => ({
      ...prev,
      hasPiece: true,
      piece,
      width: spec.widthDef,
      height: spec.heightDef,
      depth: spec.depthDef ?? prev.depth,
      style: spec.styles[0][0],
    }));
    onSelectPieceForGuide?.(piece);
  };

  // AeroForge-style parametric steppers: nudge a dimension by its spec step,
  // clamped to the same min/max the slider uses, rounded to avoid float drift.
  // The sliders rebuild the 3D view, blueprint, and cut list live on every move.
  const stepDimension = (key: 'width' | 'height' | 'depth', dir: 1 | -1) => {
    // Depth bounds are optional in the piece spec (only depth pieces set
    // them) — fall back to the same defaults the slider uses.
    const step =
      key === 'width'
        ? pieceSpec.widthStep
        : key === 'height'
          ? pieceSpec.heightStep
          : (pieceSpec.depthStep ?? 0.25);
    const min =
      key === 'width'
        ? pieceSpec.widthMin
        : key === 'height'
          ? pieceSpec.heightMin
          : (pieceSpec.depthMin ?? 0.5);
    const maxBase =
      key === 'width'
        ? pieceSpec.widthMax
        : key === 'height'
          ? pieceSpec.heightMax
          : (pieceSpec.depthMax ?? 6);
    setConfig((prev) => {
      const cur = prev[key] ?? 0;
      const max =
        config.sizeMode === 'standard' ? maxBase : Math.max(maxBase || 6, cur);
      const next = Math.round((cur + dir * step) * 100) / 100;
      return { ...prev, [key]: Math.min(Math.max(min, next), max) };
    });
  };

  const stepSpacing = (
    key: 'postSpacing' | 'picketSpacing',
    dir: 1 | -1,
  ) => {
    const [min, max, step] =
      key === 'postSpacing' ? [4, 8, 0.5] : [3, 6, 0.5];
    setConfig((prev) => ({
      ...prev,
      [key]: Math.min(
        Math.max(min, Math.round((prev[key] + dir * step) * 100) / 100),
        max,
      ),
    }));
  };

  const formatFileSize = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;

  const handleLoadSampleGate = () => {
    setConfig({
      ...SAMPLE_GATE_CONFIG,
      hasPiece: true,
    });
    setStatus({
      text: 'Loaded sample 10 ft × 6 ft gate in 3D, 2D Blueprint, and Isometric views.',
      kind: 'ok',
    });
  };

  const handleClearToEmptySpace = () => {
    setConfig((prev) => ({
      ...prev,
      hasPiece: false,
    }));
    setStatus({
      text: 'Cleared workspace to empty space in all views.',
      kind: 'ok',
    });
  };

  const handleSupplierChange = (supplierId: SupplierId) => {
    const cat = SUPPLIER_CATALOGS[supplierId];
    setConfig((prev) => ({
      ...prev,
      supplier: supplierId,
      supplierPicketId: cat.pickets[0]?.id || '',
      supplierBarId: cat.bars[0]?.id || '',
      supplierPanelId: cat.panels[0]?.id || '',
    }));
  };

  const handleInfillPatternChange = (pattern: InfillPatternType) => {
    setConfig((prev) => ({
      ...prev,
      infillPattern: pattern,
      style:
        pattern === 'horizontal-bars'
          ? 'horizontal'
          : pattern === 'solid-panel'
            ? 'solid'
            : pattern === 'scroll-panel'
              ? 'scroll'
              : 'vertical',
    }));
  };

  const handleScrollStyleChange = (scrollStyle: ScrollStyleType) => {
    setConfig((prev) => ({
      ...prev,
      scrollStyle,
      decor:
        prev.style === 'scroll'
          ? prev.decor
          : { ...prev.decor, scrolls: true },
    }));
  };

  const handleToggleCatalogLeaf = (leafId: LeafOptionId) => {
    setConfig((prev) => {
      const current = prev.selectedLeaves || [];
      const exists = current.includes(leafId);
      const next = exists
        ? current.filter((id) => id !== leafId)
        : [...current, leafId];
      return {
        ...prev,
        selectedLeaves: next,
      };
    });
  };

  const handleClearCatalogLeaves = () => {
    setConfig((prev) => ({
      ...prev,
      selectedLeaves: [],
    }));
  };

  const handlePhotoFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    if (isHeicFile(file)) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }
    const isImageMime =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
    if (!isImageMime) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setStatus({
        text: `Could not read "${file.name}" in the browser. Try another image file.`,
        kind: 'warn',
      });
    };
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
        return;
      }
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth <= 0 || probe.naturalHeight <= 0) {
          setStatus({
            text: `"${file.name}" appears empty or unreadable.`,
            kind: 'warn',
          });
          return;
        }
        setUploadedPhoto((prev) => ({
          fileName: file.name,
          dataUrl: result,
          originalDataUrl: result,
          deskew: null,
          reliefDepth: prev?.reliefDepth ?? 0.65,
          dimensions: [],
          calibration: null,
        }));
        setStatus({
          text: `Loaded "${file.name}" (Uncalibrated) across 3D View, 2D Blueprint, Photo Deskew, and Isometric View.`,
          kind: 'ok',
        });
      };
      probe.onerror = () => {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
      };
      probe.src = result;
    };
    reader.readAsDataURL(file);
  };

  const selectPortfolioStageBackground = (entry: PortfolioPhotoEntry) => {
    setStageBackdropUrl(entry.url);
    setStageBackdropLabel(entry.pieceName);
    setStageBackdropMode('photo');
    setStageBackdropOrigin('portfolio');
    setCameraError('');
    setStatus({
      text: entry.isOptionalDiagram
        ? `Set portal background to ${entry.pieceName} (Design diagram — not a photo).`
        : `Set portal background to ${entry.pieceName}. Adjust Backdrop Dim (%) if needed so the 3D model stays clear.`,
      kind: 'ok',
    });
  };

  const handleStagePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isHeicFile(file)) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }
    const isImageMime =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
    if (!isImageMime) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setStatus({
        text: `Could not read "${file.name}" in the browser.`,
        kind: 'warn',
      });
    };
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res.startsWith('data:image/')) {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
        return;
      }
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth <= 0 || probe.naturalHeight <= 0) {
          setStatus({
            text: `"${file.name}" appears empty or unreadable.`,
            kind: 'warn',
          });
          return;
        }
        setDeviceSlotBackdrop({ url: res, fileName: file.name });
        setUploadedPhoto((prev) => ({
          fileName: file.name,
          dataUrl: res,
          originalDataUrl: res,
          deskew: null,
          reliefDepth: prev?.reliefDepth ?? 0.65,
          dimensions: [],
          calibration: null,
        }));
        const portfolioAlreadyActive =
          stageBackdropOrigin === 'portfolio' &&
          stageBackdropMode === 'photo' &&
          Boolean(stageBackdropUrl);
        if (!portfolioAlreadyActive) {
          setStageBackdropUrl(res);
          setStageBackdropLabel(file.name);
          setStageBackdropMode('photo');
          setStageBackdropOrigin('device-upload');
          setCameraError('');
          setStatus({
            text: `Loaded "${file.name}" into Blank Insert Slot & active portal background. Straighten & Calibrate are ready in Photo Deskew and 2D Blueprint.`,
            kind: 'ok',
          });
        } else {
          setStatus({
            text: `Added "${file.name}" to Blank Insert Slot & Photo Deskew/Calibrate — your picked portfolio background stayed active. Click "Use on Stage" in the slot to switch.`,
            kind: 'ok',
          });
        }
      };
      probe.onerror = () => {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
      };
      probe.src = res;
    };
    reader.readAsDataURL(file);
  };

  const handleStartLiveCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Camera not available';
      setCameraError(msg);
      setStatus({ text: msg, kind: 'warn' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setStageBackdropMode('camera');
      setStageBackdropOrigin('camera');
      setStageBackdropLabel('Live device camera');
      requestAnimationFrame(() => {
        if (stageVideoRef.current) {
          stageVideoRef.current.srcObject = stream;
          void stageVideoRef.current.play().catch(() => {});
        }
      });
      setStatus({
        text: 'Live camera backdrop active behind transparent 3D ironwork.',
        kind: 'ok',
      });
    } catch {
      const msg = 'Camera not available';
      setCameraError(msg);
      setStatus({ text: msg, kind: 'warn' });
    }
  };

  const handleStopLiveCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (stageBackdropUrl) {
      setStageBackdropMode('photo');
      setStageBackdropOrigin(
        deviceSlotBackdrop && stageBackdropUrl === deviceSlotBackdrop.url
          ? 'device-upload'
          : 'portfolio',
      );
    } else {
      setStageBackdropMode('courtyard');
      setStageBackdropOrigin('courtyard');
    }
  };

  const handleArtPortalUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isHeicFile(file)) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }
    const isImageMime =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
    if (!isImageMime) {
      setStatus({
        text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
        kind: 'warn',
      });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setStatus({
        text: `Could not read "${file.name}" in the browser.`,
        kind: 'warn',
      });
    };
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res.startsWith('data:image/')) {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
        return;
      }
      const probe = new Image();
      probe.onload = () => {
        setArtPortalImgUrl(res);
        setArtPortalFileName(file.name);
        setArtPortalEnabled(true);
        setStatus({
          text: `Loaded "${file.name}" into Art-Insert Panel (${artPortalMode === 'plasma_cut' ? 'Plasma Cutout' : artPortalMode === 'relief' ? '3D Relief' : 'Infill Face'}).`,
          kind: 'ok',
        });
      };
      probe.onerror = () => {
        setStatus({
          text: `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`,
          kind: 'warn',
        });
      };
      probe.src = res;
    };
    reader.readAsDataURL(file);
  };

  const handlePlasmaPlateImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    // Support plain text (.txt) files directly as Plasma Cut TYPE text input
    if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) {
      try {
        const rawText = (await file.text()).replace(/\s+/g, ' ').trim().slice(0, 22);
        if (!rawText) {
          const msg = `"${file.name}" is empty — type a word or choose a non-empty text or image file for Plasma Cut.`;
          setPlasmaUploadNotice(msg);
          setStatus({ text: msg, kind: 'warn' });
          return;
        }
        setPlasmaUploadNotice('');
        setPlasmaText(rawText);
        setPlasmaInputSource('type');
        setPlasmaCutEnabled(true);
        setStatus({
          text: `Loaded text "${rawText}" from "${file.name}" into Plasma Cut TYPE input.`,
          kind: 'ok',
        });
      } catch {
        const msg = `Could not read "${file.name}" cleanly.`;
        setPlasmaUploadNotice(msg);
        setStatus({ text: msg, kind: 'warn' });
      }
      return;
    }

    if (isHeicFile(file)) {
      const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
      setPlasmaUploadNotice(msg);
      setStatus({ text: msg, kind: 'warn' });
      return;
    }

    const isImageOrSvg =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name);
    if (!isImageOrSvg) {
      const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
      setPlasmaUploadNotice(msg);
      setStatus({ text: msg, kind: 'warn' });
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      const msg = `Could not read "${file.name}" in the browser.`;
      setPlasmaUploadNotice(msg);
      setStatus({ text: msg, kind: 'warn' });
    };
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res.startsWith('data:image/')) {
        const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
        setPlasmaUploadNotice(msg);
        setStatus({ text: msg, kind: 'warn' });
        return;
      }
      const probe = new Image();
      probe.onload = () => {
        setPlasmaUploadNotice('');
        setPlasmaUploadUrl(res);
        setPlasmaUploadLabel(file.name);
        setPlasmaInputSource('upload');
        setPlasmaCutEnabled(true);
        setStatus({
          text: `Loaded "${file.name}" into 3D Plasma Cut steel plate (using brightness luminance threshold).`,
          kind: 'ok',
        });
      };
      probe.onerror = () => {
        const msg = `"${file.name}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table.`;
        setPlasmaUploadNotice(msg);
        setStatus({ text: msg, kind: 'warn' });
      };
      probe.src = res;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPortfolioEntry = async (entry: PortfolioPhotoEntry) => {
    const target = portfolioModalTarget;
    if (!target) return;
    if (target === 'stage-backdrop') {
      selectPortfolioStageBackground(entry);
      setPortfolioModalTarget(null);
      return;
    }

    setPortfolioBusyId(entry.id);
    try {
      const { dataUrl, fileName } = await loadPortfolioEntryAsDataUrl(entry);
      const blob = await (await fetch(dataUrl)).blob();
      if (target === 'relief' || target === 'deskew') {
        setUploadedPhoto((prev) => ({
          fileName: `${entry.pieceName} (${fileName})`,
          dataUrl,
          originalDataUrl: dataUrl,
          deskew: null,
          reliefDepth: prev?.reliefDepth ?? 0.65,
          dimensions: [],
          calibration: null,
        }));
        setStatus({
          text: `Loaded "${entry.pieceName}" from Ray's Portfolio (Uncalibrated — drag corner pins to deskew or tap 2 scale points).`,
          kind: 'ok',
        });
      } else if (target === 'sign-picture') {
        const fileObj = new File([blob], fileName, {
          type: blob.type || 'image/png',
        });
        const parsed = await processSignPictureFile(fileObj);
        setConfig((prev) => ({ ...prev, signPicture: parsed }));
        setStatus({
          text: `Loaded "${entry.pieceName}" from portfolio onto Sign Frame face.`,
          kind: 'ok',
        });
      } else if (target === 'sample-art') {
        setArtPortalImgUrl(dataUrl);
        setArtPortalFileName(entry.pieceName);
        setArtPortalEnabled(true);
        const fileObj = new File([blob], fileName, {
          type: blob.type || 'image/png',
        });
        const parsed = await processUploadedStudioFile(fileObj);
        setConfig((prev) => ({ ...prev, sampleArt: parsed }));
        setSampleArtSize(blob.size);
        setFabIntent('cut');
        setStatus({
          text: `Loaded "${entry.pieceName}" from portfolio into Art-Insert Panel & Sample Art cutout.`,
          kind: 'ok',
        });
      }
      setPortfolioModalTarget(null);
    } catch {
      setStatus({
        text: `Could not load "${entry.pieceName}" image bytes in browser.`,
        kind: 'warn',
      });
    } finally {
      setPortfolioBusyId(null);
    }
  };

  const handlePhotoInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    handlePhotoFileSelected(file);
  };

  const handleRemoveUploadedPhoto = () => {
    setUploadedPhoto(null);
    setPendingDimStart(null);
    setPendingCalStart(null);
    setDraftCalSpan(null);
    setSelectedPhotoDimId(null);
    setStatus({
      text: config.hasPiece
        ? 'Removed uploaded photo and restored your configured piece in 3D, 2D Blueprint, Photo Deskew, and Isometric View.'
        : 'Removed uploaded photo and returned to empty space in 3D, 2D Blueprint, Photo Deskew, and Isometric View.',
      kind: 'ok',
    });
  };

  const handleViewportDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!is3DViewportActive) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isPhotoDragActive) setIsPhotoDragActive(true);
  };

  const handleViewportDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!is3DViewportActive) return;
    e.preventDefault();
    e.stopPropagation();
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      setIsPhotoDragActive(false);
    }
  };

  const handleViewportDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!is3DViewportActive) return;
    e.preventDefault();
    e.stopPropagation();
    setIsPhotoDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    handlePhotoFileSelected(file);
  };

  const applyColorHex = (hex: string) => {
    if (selectedColorTarget === 'whole') {
      setConfig((prev) => ({ ...prev, customColor: hex }));
    } else {
      setConfig((prev) => ({
        ...prev,
        areaColors: {
          ...prev.areaColors,
          [selectedColorTarget]: hex,
        },
      }));
    }
  };

  const applyGradientColor = (h: number, s: number, l: number) => {
    const hex = hslToHex(h, s, l);
    setGradientHue(h);
    setGradientSat(s);
    setGradientLight(l);
    applyColorHex(hex);
  };

  const handleGradientScaleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    const yRatio = Math.max(
      0,
      Math.min(1, (e.clientY - rect.top) / rect.height),
    );
    const hue = Math.round(xRatio * 360);
    const light = Math.round(78 - yRatio * 64);
    applyGradientColor(hue, gradientSat, light);
  };

  const handleResetSelectedArea = () => {
    if (selectedColorTarget === 'whole') {
      setConfig((prev) => ({ ...prev, customColor: null }));
      return;
    }
    setConfig((prev) => {
      const nextAreas = { ...prev.areaColors };
      delete nextAreas[selectedColorTarget];
      return { ...prev, areaColors: nextAreas };
    });
  };

  const handleResetAllColors = () => {
    setConfig((prev) => ({
      ...prev,
      customColor: null,
      areaColors: {},
    }));
  };

  const handleStudioFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingSampleArt(true);
    try {
      const prevPreview = config.sampleArt?.previewUrl;
      const prevDownload = config.sampleArt?.downloadUrl;
      const parsed = await processUploadedStudioFile(file);
      if (prevPreview && prevPreview.startsWith('blob:')) {
        URL.revokeObjectURL(prevPreview);
      }
      if (prevDownload && prevDownload !== prevPreview && prevDownload.startsWith('blob:')) {
        URL.revokeObjectURL(prevDownload);
      }
      setConfig((prev) => ({ ...prev, sampleArt: parsed }));
      setSampleArtSize(file.size);
      // Fabrication intent follows what the file actually is — a 3D model
      // defaults to print, a drawing to cut, anything else to reference.
      if (parsed.kind === 'model3d') setFabIntent('print');
      else if (parsed.kind === 'dxf' || parsed.kind === 'svg')
        setFabIntent('cut');
      else setFabIntent('reference');
      if (parsed.kind === 'photo') {
        setStatus({
          text: `Loaded "${parsed.fileName}" — reference preview ready with browser-generated 3D relief heightmap and flat plasma cut-pattern outline.`,
          kind: 'ok',
        });
      } else if (parsed.kind === 'model3d') {
        setStatus({
          text: `Loaded 3D model "${parsed.fileName}" directly into the 3D studio scene.`,
          kind: 'ok',
        });
      } else if (parsed.kind === 'dxf' || parsed.kind === 'svg') {
        const segCount = parsed.cutSegments?.length ?? 0;
        setStatus({
          text: `Loaded drawing "${parsed.fileName}" (${segCount} outline segments ready for cut pattern & 3D preview).`,
          kind: 'ok',
        });
      } else {
        setStatus({
          text: `"${parsed.fileName}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table. Stored as a downloadable reference.`,
          kind: 'warn',
        });
      }
    } catch (err) {
      setStatus({
        text:
          err instanceof Error
            ? `Could not read file: ${err.message}`
            : 'Could not read the uploaded file.',
        kind: 'warn',
      });
    } finally {
      setUploadingSampleArt(false);
    }
  };

  const clearSampleArt = () => {
    if (config.sampleArt?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(config.sampleArt.previewUrl);
    }
    if (config.sampleArt?.downloadUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(config.sampleArt.downloadUrl);
    }
    setConfig((prev) => ({ ...prev, sampleArt: null }));
    setSampleArtSize(null);
  };

  const handleSignPictureUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingSignPic(true);
    try {
      const prevPreview = config.signPicture?.previewUrl;
      const parsed = await processSignPictureFile(file);
      if (prevPreview && prevPreview.startsWith('blob:')) {
        URL.revokeObjectURL(prevPreview);
      }
      setConfig((prev) => ({ ...prev, signPicture: parsed }));
      setStatus({
        text: parsed.needsConversion
          ? `"${parsed.fileName}" — This file type can't be shown or cut here — the app uses images for photos, STL/DXF for models, and exports DXF for the table. Stored as a downloadable reference.`
          : `Placed "${parsed.fileName}" on Sign Frame face — move or resize below.`,
        kind: parsed.needsConversion ? 'warn' : 'ok',
      });
    } finally {
      setUploadingSignPic(false);
    }
  };

  const clearSignPicture = () => {
    if (config.signPicture?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(config.signPicture.previewUrl);
    }
    setConfig((prev) => ({ ...prev, signPicture: null }));
  };

  const handleDetectInstalledFonts = async () => {
    const fn = (window as unknown as { queryLocalFonts?: () => Promise<Array<{ family: string }>> }).queryLocalFonts;
    if (typeof fn !== 'function') {
      setLocalFontsChecked(true);
      setStatus({
        text: 'Your browser does not expose local installed fonts — all 45 Google Fonts & standard System Fonts remain available in the picker.',
        kind: 'ok',
      });
      return;
    }
    try {
      const list = await fn();
      const seen = new Set(SIGN_FONT_LIBRARY.map((f) => f.label.toLowerCase()));
      const extras: FontOption[] = [];
      list.forEach((f) => {
        if (f.family && !seen.has(f.family.toLowerCase())) {
          seen.add(f.family.toLowerCase());
          extras.push({
            family: `'${f.family}', sans-serif`,
            label: `${f.family} (Installed)`,
            category: 'System',
          });
        }
      });
      setInstalledFonts(extras.slice(0, 120));
      setLocalFontsChecked(true);
      setStatus({
        text: `Loaded ${extras.length} installed fonts from your computer into the Sign Frame font picker.`,
        kind: 'ok',
      });
    } catch {
      setLocalFontsChecked(true);
      setStatus({
        text: 'Local font access was declined — using all built-in Google Fonts & standard System Fonts.',
        kind: 'ok',
      });
    }
  };

  const getCanvasNormPos = (
    canvas: HTMLCanvasElement | null,
    e: ReactPointerEvent<HTMLCanvasElement>,
  ): [number, number] | null => {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return [
      +Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)).toFixed(4),
      +Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)).toFixed(4),
    ];
  };

  const handleSignDrawDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasNormPos(signDrawCanvasRef.current, e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({
      color: config.signDrawColor,
      width: config.signDrawWidth,
      points: [pt],
    });
  };

  const handleSignDrawMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeStroke) return;
    const pt = getCanvasNormPos(signDrawCanvasRef.current, e);
    if (!pt) return;
    setActiveStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null,
    );
  };

  const handleSignDrawUp = () => {
    if (!activeStroke) return;
    const finished = activeStroke;
    setActiveStroke(null);
    if (finished.points.length > 0) {
      setConfig((prev) => ({
        ...prev,
        signStrokes: [...prev.signStrokes, finished],
      }));
    }
  };

  // Freehand Draw handlers for Plasma Cut Steel Plate (Pen, Marker, Eraser, Line, Circle, Rectangle, Undo, Redo, Clear)
  const handlePlasmaDrawPointerDown = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvas = plasmaDrawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));

    const isErase = plasmaDrawTool === 'eraser';
    const isMarker = plasmaDrawTool === 'marker';
    const widthNorm = isErase
      ? Math.max(0.04, (plasmaDrawWidthIn * 1.8) / Math.max(6, plasmaPlateWIn))
      : isMarker
        ? Math.max(0.035, (plasmaDrawWidthIn * 1.5) / Math.max(6, plasmaPlateWIn))
        : Math.max(0.02, plasmaDrawWidthIn / Math.max(6, plasmaPlateWIn));

    setPlasmaDrawStartPoint([nx, ny]);

    setPlasmaDrawActiveStroke({
      id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      points: [[nx, ny]],
      isClosed: false,
      isErase,
      widthNorm,
      fill: plasmaDrawFillClosed,
    });
    setPlasmaInputSource('draw');
    setPlasmaCutEnabled(true);
  };

  const handlePlasmaDrawPointerMove = (
    e: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    if (!plasmaDrawActiveStroke) return;
    const canvas = plasmaDrawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));

    if (plasmaDrawTool === 'line' && plasmaDrawStartPoint) {
      setPlasmaDrawActiveStroke((prev) =>
        prev
          ? {
              ...prev,
              points: [plasmaDrawStartPoint, [nx, ny]],
              isClosed: false,
            }
          : null,
      );
    } else if (plasmaDrawTool === 'circle' && plasmaDrawStartPoint) {
      const [cx, cy] = plasmaDrawStartPoint;
      const r = Math.max(0.01, Math.hypot(nx - cx, ny - cy));
      const circlePts: Array<[number, number]> = [];
      const numPts = 32;
      for (let i = 0; i < numPts; i++) {
        const a = (i / numPts) * Math.PI * 2;
        const px = Math.max(0.01, Math.min(0.99, cx + r * Math.cos(a)));
        const py = Math.max(0.01, Math.min(0.99, cy + r * Math.sin(a)));
        circlePts.push([px, py]);
      }
      setPlasmaDrawActiveStroke((prev) =>
        prev
          ? {
              ...prev,
              points: circlePts,
              isClosed: true,
              fill: plasmaDrawFillClosed,
            }
          : null,
      );
    } else if (plasmaDrawTool === 'rectangle' && plasmaDrawStartPoint) {
      const [x0, y0] = plasmaDrawStartPoint;
      const rectPts: Array<[number, number]> = [
        [x0, y0],
        [nx, y0],
        [nx, ny],
        [x0, ny],
        [x0, y0],
      ];
      setPlasmaDrawActiveStroke((prev) =>
        prev
          ? {
              ...prev,
              points: rectPts,
              isClosed: true,
              fill: plasmaDrawFillClosed,
            }
          : null,
      );
    } else {
      // Pen, Marker, Eraser: continuous stroke
      setPlasmaDrawActiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, [nx, ny]] } : null,
      );
    }
  };

  const handlePlasmaDrawPointerUp = () => {
    if (!plasmaDrawActiveStroke) return;
    const finished = plasmaDrawActiveStroke;
    setPlasmaDrawActiveStroke(null);
    setPlasmaDrawStartPoint(null);
    if (finished.points.length > 0) {
      setPlasmaDrawStrokes((prev) => [...prev, finished]);
      setPlasmaDrawRedoStack([]); // New stroke clears redo stack
    }
  };

  const handlePlasmaDrawCloseShape = () => {
    setPlasmaDrawStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (last.points.length < 3 || last.isClosed) return prev;
      const closed: PlasmaDrawStroke = {
        ...last,
        isClosed: true,
        fill: plasmaDrawFillClosed,
      };
      return [...prev.slice(0, -1), closed];
    });
  };

  const handlePlasmaDrawSmooth = () => {
    setPlasmaDrawStrokes((prev) =>
      prev.map((s) => ({
        ...s,
        points: smoothPlasmaPoints(s.points, 2, s.isClosed),
      })),
    );
  };

  const handlePlasmaDrawUndo = () => {
    setPlasmaDrawStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPlasmaDrawRedoStack((r) => [...r, [last]]);
      return prev.slice(0, -1);
    });
  };

  const handlePlasmaDrawRedo = () => {
    setPlasmaDrawRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      setPlasmaDrawStrokes((s) => [...s, ...restored]);
      return prev.slice(0, -1);
    });
  };

  const handlePlasmaDrawClear = () => {
    if (plasmaDrawStrokes.length > 0) {
      setPlasmaDrawRedoStack((r) => [...r, plasmaDrawStrokes]);
      setPlasmaDrawStrokes([]);
    }
  };

  // Free drawing handlers for 3D overlay
  const handle3DDrawDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (interactionMode !== 'draw') return;
    const pt = getCanvasNormPos(canvas3dDrawRef.current, e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveFreeStroke3D({
      color: config.freeDrawColor,
      width: config.freeDrawWidth,
      points: [pt],
    });
  };

  const handle3DDrawMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeFreeStroke3D || interactionMode !== 'draw') return;
    const pt = getCanvasNormPos(canvas3dDrawRef.current, e);
    if (!pt) return;
    setActiveFreeStroke3D((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null,
    );
  };

  const handle3DDrawUp = () => {
    if (!activeFreeStroke3D) return;
    const finished = activeFreeStroke3D;
    setActiveFreeStroke3D(null);
    if (finished.points.length > 0) {
      setConfig((prev) => ({
        ...prev,
        freeDrawStrokes3D: [...prev.freeDrawStrokes3D, finished],
      }));
    }
  };

  const getPhotoNormFromClient = (
    clientX: number,
    clientY: number,
    requireInside = false,
  ): [number, number] | null => {
    const canvas = blueprintCanvasRef.current;
    if (!canvas || !photoReliefEntry) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const cx = ((clientX - rect.left) / rect.width) * 1100;
    const cy = ((clientY - rect.top) / rect.height) * 740;
    const pRect = getUploadedPhoto2DRect(photoReliefEntry.aspect);
    if (
      requireInside &&
      (cx < pRect.x - 10 ||
        cx > pRect.x + pRect.w + 10 ||
        cy < pRect.y - 10 ||
        cy > pRect.y + pRect.h + 10)
    ) {
      return null;
    }
    const nx = +Math.max(0, Math.min(1, (cx - pRect.x) / pRect.w)).toFixed(4);
    const ny = +Math.max(0, Math.min(1, (cy - pRect.y) / pRect.h)).toFixed(4);
    return [nx, ny];
  };

  const handleDeletePhotoDimension = (dimId: string) => {
    setUploadedPhoto((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        dimensions: (prev.dimensions || []).filter((d) => d.id !== dimId),
      };
    });
    if (selectedPhotoDimId === dimId) setSelectedPhotoDimId(null);
  };

  const handleClearAllPhotoDimensions = () => {
    setUploadedPhoto((prev) => (prev ? { ...prev, dimensions: [] } : prev));
    setPendingDimStart(null);
    setSelectedPhotoDimId(null);
  };

  const handleApplyPhotoScaleCalibration = () => {
    const val = parseFloat(calLengthInput);
    if (!draftCalSpan || !Number.isFinite(val) || val <= 0) {
      setStatus({
        text: 'Enter a valid positive number for the known length to calibrate scale.',
        kind: 'warn',
      });
      return;
    }
    setUploadedPhoto((prev) =>
      prev
        ? {
            ...prev,
            calibration: {
              ...draftCalSpan,
              knownLength: val,
              unit: calUnitInput,
              featureLabel: calFeatureInput.trim() || undefined,
            },
          }
        : prev,
    );
    setDraftCalSpan(null);
    setPendingCalStart(null);
    setPhoto2DMode('add');
    setStatus({
      text: `Scale calibrated (${calFeatureInput.trim() || 'reference span'} = ${val} ${calUnitInput}). Existing and new dimensions now show real-world lengths.`,
      kind: 'ok',
    });
  };

  const handleClearPhotoCalibration = () => {
    setUploadedPhoto((prev) => (prev ? { ...prev, calibration: null } : prev));
    setPendingCalStart(null);
    setDraftCalSpan(null);
    setStatus({
      text: 'Scale calibration cleared — dimensions reverted to % of photo width.',
      kind: 'ok',
    });
  };

  const startPhotoHandleDrag = (
    kind: 'p1' | 'p2' | 'move',
    dim: PhotoDimension,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    const norm = getPhotoNormFromClient(e.clientX, e.clientY, false);
    if (!norm) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedPhotoDimId(dim.id);
    photoDragRef.current = {
      kind,
      dimId: dim.id,
      startNorm: norm,
      orig: { ...dim },
    };
  };

  const movePhotoHandleDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = photoDragRef.current;
    if (!drag) return;
    e.stopPropagation();
    const norm = getPhotoNormFromClient(e.clientX, e.clientY, false);
    if (!norm) return;
    const [nx, ny] = norm;
    setUploadedPhoto((prev) => {
      if (!prev) return prev;
      const nextDims = (prev.dimensions || []).map((d) => {
        if (d.id !== drag.dimId) return d;
        if (drag.kind === 'p1') {
          return { ...d, x1: nx, y1: ny };
        }
        if (drag.kind === 'p2') {
          return { ...d, x2: nx, y2: ny };
        }
        let dx = nx - drag.startNorm[0];
        let dy = ny - drag.startNorm[1];
        const minX = Math.min(drag.orig.x1, drag.orig.x2);
        const maxX = Math.max(drag.orig.x1, drag.orig.x2);
        const minY = Math.min(drag.orig.y1, drag.orig.y2);
        const maxY = Math.max(drag.orig.y1, drag.orig.y2);
        if (minX + dx < 0) dx = -minX;
        if (maxX + dx > 1) dx = 1 - maxX;
        if (minY + dy < 0) dy = -minY;
        if (maxY + dy > 1) dy = 1 - maxY;
        return {
          ...d,
          x1: +(drag.orig.x1 + dx).toFixed(4),
          y1: +(drag.orig.y1 + dy).toFixed(4),
          x2: +(drag.orig.x2 + dx).toFixed(4),
          y2: +(drag.orig.y2 + dy).toFixed(4),
        };
      });
      return { ...prev, dimensions: nextDims };
    });
  };

  const endPhotoHandleDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!photoDragRef.current) return;
    e.stopPropagation();
    photoDragRef.current = null;
  };

  // Pointer handlers for 2D Blueprint (free drawing with pen, marker, eraser, line, circle, rectangle + photo tap-to-dimension / calibrate + picket select)
  const handle2DCanvasDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasNormPos(blueprintCanvasRef.current, e);
    if (!pt) return;
    if (interactionMode === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);

      if (blueprintDrawTool === 'eraser') {
        // Erase closest stroke to pointer tap
        setConfig((prev) => ({
          ...prev,
          freeDrawStrokes2D: prev.freeDrawStrokes2D.filter((s) => {
            return !s.points.some(([sx, sy]) => Math.hypot(sx - pt[0], sy - pt[1]) < 0.05);
          }),
        }));
        return;
      }

      setBlueprintDrawStartPoint(pt);
      const isMarker = blueprintDrawTool === 'marker';
      const strokeColor = isMarker ? 'rgba(232, 163, 23, 0.45)' : config.freeDrawColor;
      const strokeWidth = isMarker ? Math.max(8, config.freeDrawWidth * 2.2) : config.freeDrawWidth;

      setActiveFreeStroke2D({
        color: strokeColor,
        width: strokeWidth,
        points: [pt],
      });
      return;
    }

    if (uploadedPhoto) {
      if (e.isPrimary && (photo2DMode === 'add' || photo2DMode === 'calibrate')) {
        canvas2dTapRef.current = {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
        };
      }
      return;
    }

    const hitIdx = hitTestBlueprintPicket(pt[0], pt[1], config);
    if (hitIdx !== null) {
      setConfig((prev) => ({ ...prev, selectedPicketIndex: hitIdx }));
      setStatus({
        text: `Selected Picket #${hitIdx + 1} on 2D Blueprint — tap Knuckle, Emblem, or Leaf to attach an accent.`,
        kind: 'ok',
      });
    }
  };

  const handle2DCanvasMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeFreeStroke2D || interactionMode !== 'draw') return;
    const pt = getCanvasNormPos(blueprintCanvasRef.current, e);
    if (!pt) return;

    if (blueprintDrawTool === 'line' && blueprintDrawStartPoint) {
      setActiveFreeStroke2D((prev) =>
        prev ? { ...prev, points: [blueprintDrawStartPoint, pt] } : null,
      );
    } else if (blueprintDrawTool === 'circle' && blueprintDrawStartPoint) {
      const [cx, cy] = blueprintDrawStartPoint;
      const r = Math.max(0.01, Math.hypot(pt[0] - cx, pt[1] - cy));
      const circlePts: Array<[number, number]> = [];
      const numPts = 32;
      for (let i = 0; i < numPts; i++) {
        const a = (i / numPts) * Math.PI * 2;
        const px = Math.max(0.01, Math.min(0.99, cx + r * Math.cos(a)));
        const py = Math.max(0.01, Math.min(0.99, cy + r * Math.sin(a)));
        circlePts.push([px, py]);
      }
      setActiveFreeStroke2D((prev) =>
        prev ? { ...prev, points: circlePts } : null,
      );
    } else if (blueprintDrawTool === 'rectangle' && blueprintDrawStartPoint) {
      const [x0, y0] = blueprintDrawStartPoint;
      const rectPts: Array<[number, number]> = [
        [x0, y0],
        [pt[0], y0],
        [pt[0], pt[1]],
        [x0, pt[1]],
        [x0, y0],
      ];
      setActiveFreeStroke2D((prev) =>
        prev ? { ...prev, points: rectPts } : null,
      );
    } else {
      // Pen & Marker continuous stroke
      setActiveFreeStroke2D((prev) =>
        prev ? { ...prev, points: [...prev.points, pt] } : null,
      );
    }
  };

  const handle2DCanvasUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activeFreeStroke2D) {
      const finished = activeFreeStroke2D;
      setActiveFreeStroke2D(null);
      setBlueprintDrawStartPoint(null);
      if (finished.points.length > 0) {
        setConfig((prev) => ({
          ...prev,
          freeDrawStrokes2D: [...prev.freeDrawStrokes2D, finished],
        }));
        setBlueprintDrawRedoStack([]); // New stroke clears redo stack
      }
      return;
    }

    if (
      uploadedPhoto &&
      canvas2dTapRef.current &&
      canvas2dTapRef.current.pointerId === e.pointerId
    ) {
      const tapStart = canvas2dTapRef.current;
      canvas2dTapRef.current = null;
      const moveDist = Math.hypot(
        e.clientX - tapStart.clientX,
        e.clientY - tapStart.clientY,
      );
      if (moveDist > 14) return;
      const norm = getPhotoNormFromClient(e.clientX, e.clientY, true);
      if (!norm) return;

      if (photo2DMode === 'calibrate') {
        if (!pendingCalStart) {
          setPendingCalStart(norm);
          setDraftCalSpan(null);
        } else {
          if (Math.hypot(norm[0] - pendingCalStart[0], norm[1] - pendingCalStart[1]) < 0.008) {
            setStatus({
              text: 'Tap a second calibration point farther from the first point.',
              kind: 'warn',
            });
            return;
          }
          setDraftCalSpan({
            x1: pendingCalStart[0],
            y1: pendingCalStart[1],
            x2: norm[0],
            y2: norm[1],
          });
          setPendingCalStart(null);
        }
        return;
      }

      if (photo2DMode === 'add') {
        if (!pendingDimStart) {
          setPendingDimStart(norm);
        } else {
          if (Math.hypot(norm[0] - pendingDimStart[0], norm[1] - pendingDimStart[1]) < 0.008) {
            setStatus({
              text: 'Tap a second point farther away to finish this dimension.',
              kind: 'warn',
            });
            return;
          }
          const newDim: PhotoDimension = {
            id: `dim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            x1: pendingDimStart[0],
            y1: pendingDimStart[1],
            x2: norm[0],
            y2: norm[1],
          };
          setPendingDimStart(null);
          setSelectedPhotoDimId(newDim.id);
          setUploadedPhoto((prev) =>
            prev
              ? {
                  ...prev,
                  dimensions: [...(prev.dimensions || []), newDim],
                }
              : prev,
          );
        }
      }
    }
  };

  // Tap-to-place & remove picket accents without unfreezing or moving camera
  const handleAttachAccentToSelected = (accent: PicketAccentType) => {
    setActiveAccentTool(accent);
    if (!supportsPickets) {
      setStatus({
        text: 'Pickets are available on Gate and Railing (non-solid style). Switch piece type to add picket accents.',
        kind: 'warn',
      });
      return;
    }
    if (
      config.selectedPicketIndex === null ||
      config.selectedPicketIndex < 0 ||
      config.selectedPicketIndex >= picketStats.totalPickets
    ) {
      setStatus({
        text: `Accent tool "${accent}" selected — tap or click any picket on the 3D or 2D model first to select it.`,
        kind: 'ok',
      });
      return;
    }
    const idx = config.selectedPicketIndex;
    setConfig((prev) => {
      const existing = prev.picketAccents[idx] || [];
      return {
        ...prev,
        picketAccents: {
          ...prev.picketAccents,
          [idx]: [...existing, accent],
        },
      };
    });
    const labelMap: Record<PicketAccentType, string> = {
      knuckle: 'Knuckle',
      emblem: 'Emblem',
      leaf: 'Leaf',
    };
    setStatus({
      text: `Attached ${labelMap[accent]} to Picket #${idx + 1}.`,
      kind: 'ok',
    });
  };

  const handleRemoveAccentFromSelected = (removeIndex?: number) => {
    const idx = config.selectedPicketIndex;
    if (idx === null) return;
    setConfig((prev) => {
      const existing = prev.picketAccents[idx] || [];
      if (!existing.length) return prev;
      const nextList =
        typeof removeIndex === 'number'
          ? existing.filter((_, i) => i !== removeIndex)
          : existing.slice(0, -1);
      const nextAccents = { ...prev.picketAccents };
      if (nextList.length === 0) {
        delete nextAccents[idx];
      } else {
        nextAccents[idx] = nextList;
      }
      return {
        ...prev,
        picketAccents: nextAccents,
      };
    });
    setStatus({
      text: `Removed accent from Picket #${idx + 1}.`,
      kind: 'ok',
    });
  };

  const updateDimensionValue = (
    field: 'width' | 'height' | 'depth',
    rawValue: string,
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setConfig((prev) => ({
      ...prev,
      [field]: Math.min(200, Math.max(0.25, parsed)),
    }));
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 4000);
  };

  const handleDownloadDxf = () => {
    const hasPlasmaDxf = Boolean(plasmaCutEnabled && plasmaAnalysis);
    if (!config.hasPiece && !hasPlasmaDxf) {
      setStatus({
        text: 'No piece configured yet. Select a piece type, enable Plasma Cut, or click "Load sample gate" before downloading DXF.',
        kind: 'warn',
      });
      return;
    }
    const { content, entityCount, widthIn, heightIn } = generateCutDxf(
      config,
      hasPlasmaDxf && plasmaAnalysis
        ? {
            enabled: true,
            widthIn: plasmaAnalysis.plateWidthIn,
            heightIn: plasmaAnalysis.plateHeightIn,
            loopsNorm: plasmaAnalysis.loopsNorm,
            label: plasmaAnalysis.label,
          }
        : null,
    );
    const blob = new Blob([content], { type: 'application/dxf' });
    downloadBlob(
      blob,
      config.hasPiece
        ? `rays-ironworks-${config.piece}-cut.dxf`
        : 'rays-ironworks-plasma-plate-cut.dxf',
    );
    setStatus({
      text: `DXF file saved for CNC plasma table (${widthIn}" × ${heightIn}", ${entityCount} vector entities on CUT layer${hasPlasmaDxf ? ' including Plasma Cut plate contours' : ''}).`,
      kind: 'ok',
    });
  };

  const handleDownloadStl = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before downloading STL.',
        kind: 'warn',
      });
      return;
    }
    if (!sceneRef.current || webglFailed) {
      setStatus({
        text: '3D model STL export requires the 3D scene to be active.',
        kind: 'warn',
      });
      return;
    }
    const blob = sceneRef.current.exportStl();
    if (!blob || !blob.size) {
      setStatus({
        text: 'Could not generate STL mesh for this configuration.',
        kind: 'warn',
      });
      return;
    }
    downloadBlob(blob, `rays-ironworks-${config.piece}.stl`);
    setStatus({
      text: `3D STL model saved (${Math.round(blob.size / 1024)} KB, scaled in inches for 3D printing or CNC).`,
      kind: 'ok',
    });
  };

  const handleCaptureStill = async () => {
    if (!sceneRef.current || webglFailed) {
      setStatus({
        text: 'The 3D viewer is not available in this browser — use the 2D Blueprint view or technical drawings.',
        kind: 'warn',
      });
      return;
    }
    const blob = await sceneRef.current.captureStill();
    if (!blob) {
      setStatus({
        text: 'The still image could not be captured in this browser.',
        kind: 'warn',
      });
      return;
    }
    const hasStageComposite =
      config.freeDrawStrokes3D.length > 0 ||
      stageBackdropMode === 'photo' ||
      stageBackdropMode === 'camera' ||
      leftPierMaskPct > 0 ||
      rightPierMaskPct > 0;
    if (hasStageComposite) {
      try {
        const url = URL.createObjectURL(blob);
        const fgImg = new Image();
        await new Promise<void>((resolve, reject) => {
          fgImg.onload = () => resolve();
          fgImg.onerror = () => reject(new Error('load failed'));
          fgImg.src = url;
        });
        const comp = document.createElement('canvas');
        comp.width = fgImg.naturalWidth || 1280;
        comp.height = fgImg.naturalHeight || 720;
        const cctx = comp.getContext('2d');
        if (cctx) {
          cctx.fillStyle = '#0e0e10';
          cctx.fillRect(0, 0, comp.width, comp.height);

          if (stageBackdropMode === 'photo' && stageBackdropUrl) {
            const bgImg = new Image();
            await new Promise<void>((res) => {
              bgImg.onload = () => res();
              bgImg.onerror = () => res();
              bgImg.src = stageBackdropUrl;
            });
            if (bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
              const s = Math.min(
                comp.width / bgImg.naturalWidth,
                comp.height / bgImg.naturalHeight,
              );
              const dw = bgImg.naturalWidth * s;
              const dh = bgImg.naturalHeight * s;
              cctx.drawImage(
                bgImg,
                (comp.width - dw) / 2,
                (comp.height - dh) / 2,
                dw,
                dh,
              );
            }
          } else if (
            stageBackdropMode === 'camera' &&
            stageVideoRef.current &&
            stageVideoRef.current.videoWidth > 0
          ) {
            const vid = stageVideoRef.current;
            const s = Math.min(
              comp.width / vid.videoWidth,
              comp.height / vid.videoHeight,
            );
            const dw = vid.videoWidth * s;
            const dh = vid.videoHeight * s;
            cctx.drawImage(
              vid,
              (comp.width - dw) / 2,
              (comp.height - dh) / 2,
              dw,
              dh,
            );
          }

          if (
            (stageBackdropMode === 'photo' || stageBackdropMode === 'camera') &&
            stageBackdropDim > 0
          ) {
            cctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, stageBackdropDim / 100)})`;
            cctx.fillRect(0, 0, comp.width, comp.height);
          }

          cctx.drawImage(fgImg, 0, 0, comp.width, comp.height);

          if (leftPierMaskPct > 0) {
            cctx.fillStyle = '#0c0d10';
            cctx.fillRect(0, 0, (comp.width * leftPierMaskPct) / 100, comp.height);
          }
          if (rightPierMaskPct > 0) {
            const rw = (comp.width * rightPierMaskPct) / 100;
            cctx.fillStyle = '#0c0d10';
            cctx.fillRect(comp.width - rw, 0, rw, comp.height);
          }

          if (config.freeDrawStrokes3D.length > 0) {
            drawFreeStrokesOverlay(cctx, config.freeDrawStrokes3D, comp.width, comp.height);
          }

          URL.revokeObjectURL(url);
          const mergedBlob = await new Promise<Blob | null>((res) =>
            comp.toBlob(res, 'image/png'),
          );
          if (mergedBlob) {
            downloadBlob(mergedBlob, 'rays-ironworks-design.png');
            setStatus({
              text: 'Still image saved (PNG) composited with active stage background, masks, and 3D model.',
              kind: 'ok',
            });
            return;
          }
        }
        URL.revokeObjectURL(url);
      } catch {
        // fallback to base still
      }
    }
    downloadBlob(blob, 'rays-ironworks-design.png');
    setStatus({
      text: 'Still image saved (PNG). This is a visualization of your configured piece — the finished piece is built by Ray to your exact measurements.',
      kind: 'ok',
    });
  };

  const handleRecordTurntable = () => {
    if (!sceneRef.current || webglFailed) {
      setStatus({
        text: 'Video recording is not available without the 3D viewer.',
        kind: 'warn',
      });
      return;
    }
    setRecording(true);
    setStatus({
      text: 'Recording your turntable video… one full rotation, about 8 seconds.',
      kind: '',
    });

    sceneRef.current.recordTurntable(
      (sec) => {
        setStatus({
          text: `Recording your turntable video… ${sec} of 8 seconds.`,
          kind: '',
        });
      },
      (blob, ext, error) => {
        setRecording(false);
        if (error || !blob) {
          setStatus({
            text:
              error ||
              'Video recording is not available in this browser — use “Still PNG” instead.',
            kind: 'warn',
          });
          return;
        }
        downloadBlob(blob, `rays-ironworks-turntable.${ext}`);
        setStatus({
          text: `Turntable video saved (${ext.toUpperCase()}, one full rotation). This is a visualization of your configured piece — the finished piece is built by Ray to your exact measurements.`,
          kind: 'ok',
        });
      },
    );
  };

  const handleDownloadPdf = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before downloading PDF.',
        kind: 'warn',
      });
      return;
    }
    const blob = generateCutSpecPdf(config);
    downloadBlob(blob, `rays-ironworks-${config.piece}-spec.pdf`);
    setStatus({
      text: 'PDF cut sheet & shop specification saved with dimensions, supplier catalog sizes, and BOM.',
      kind: 'ok',
    });
  };

  const handleDownloadByFormat = (fmt: CutShareFormat) => {
    if (fmt === 'dxf') handleDownloadDxf();
    else if (fmt === 'stl') handleDownloadStl();
    else handleDownloadPdf();
  };

  const handleGenerateShareLink = async (fmt: CutShareFormat = shareFormat) => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before generating a cut link.',
        kind: 'warn',
      });
      return '';
    }
    const url = await encodeCutShareUrl(config, fmt);
    setShareUrl(url);
    setShareCopied(false);
    setStatus({
      text: `Shareable ${fmt.toUpperCase()} cut link created — copy it or share by email.`,
      kind: 'ok',
    });
    return url;
  };

  const handleCopyShareLink = async () => {
    const url = shareUrl || (await handleGenerateShareLink(shareFormat));
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 3000);
    } catch {
      setStatus({
        text: 'Select and copy the share link from the box below.',
        kind: 'ok',
      });
    }
  };

  const handleDownloadBlueprint = () => {
    if (!config.hasPiece && !uploadedPhoto) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before saving the blueprint.',
        kind: 'warn',
      });
      return;
    }
    const bp = blueprintCanvasRef.current;
    if (!bp) return;
    drawBlueprint(bp, config, uploadedPhoto);
    bp.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(
        blob,
        uploadedPhoto
          ? 'rays-ironworks-photo-2d-elevation.png'
          : 'rays-ironworks-blueprint.png',
      );
      setStatus({
        text: uploadedPhoto
          ? 'Uploaded Photo 2D Elevation Blueprint saved (PNG) with dimensions and scale notes.'
          : '2D Technical Blueprint saved (PNG) with dimensions, thickness callouts, isometric view, and materials list.',
        kind: 'ok',
      });
    }, 'image/png');
  };

  const handleDownloadTechnicalPng = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before saving technical drawing.',
        kind: 'warn',
      });
      return;
    }
    const c = techCanvasRef.current;
    if (!c) return;
    drawTechnicalDrawing(c, config);
    c.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, `rays-ironworks-${config.piece}-technical-drawing.png`);
      setStatus({
        text: 'Technical Drawing saved as PNG with live front elevation dimensions, picket count/spacing, and BOM.',
        kind: 'ok',
      });
    }, 'image/png');
  };

  const handleDownloadTechnicalPdf = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before saving technical drawing PDF.',
        kind: 'warn',
      });
      return;
    }
    const c = techCanvasRef.current;
    if (!c) return;
    drawTechnicalDrawing(c, config);
    const blob = generateCanvasPdfBlob(
      c,
      `Ray's Ironworks - Technical Drawing (${PIECES[config.piece].label})`,
    );
    downloadBlob(blob, `rays-ironworks-${config.piece}-technical-drawing.pdf`);
    setStatus({
      text: 'Technical Drawing saved as PDF.',
      kind: 'ok',
    });
  };

  const handleDownloadIsometricPng = () => {
    if (!config.hasPiece && !uploadedPhoto) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before saving isometric view.',
        kind: 'warn',
      });
      return;
    }
    const c = isoCanvasRef.current;
    if (!c) return;
    drawIsometricBlueprint(c, config, uploadedPhoto);
    c.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(
        blob,
        uploadedPhoto
          ? 'rays-ironworks-photo-isometric.png'
          : `rays-ironworks-${config.piece}-isometric-blueprint.png`,
      );
      setStatus({
        text: uploadedPhoto
          ? 'Uploaded Photo Isometric View saved as PNG.'
          : 'Isometric Blueprint View saved as PNG.',
        kind: 'ok',
      });
    }, 'image/png');
  };

  const handleDownloadIsometricPdf = () => {
    if (!config.hasPiece && !uploadedPhoto) {
      setStatus({
        text: 'No piece configured yet. Select a piece type or click "Load sample gate" before saving isometric PDF.',
        kind: 'warn',
      });
      return;
    }
    const c = isoCanvasRef.current;
    if (!c) return;
    drawIsometricBlueprint(c, config, uploadedPhoto);
    const blob = generateCanvasPdfBlob(
      c,
      uploadedPhoto
        ? "Ray's Ironworks - Uploaded Photo Isometric View"
        : `Ray's Ironworks - Isometric Blueprint View (${PIECES[config.piece].label})`,
    );
    downloadBlob(
      blob,
      uploadedPhoto
        ? 'rays-ironworks-photo-isometric.pdf'
        : `rays-ironworks-${config.piece}-isometric-blueprint.pdf`,
    );
    setStatus({
      text: uploadedPhoto
        ? 'Uploaded Photo Isometric View saved as PDF.'
        : 'Isometric Blueprint View saved as PDF.',
      kind: 'ok',
    });
  };

  const handleDownloadCutListPng = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No pieces yet. Select a piece type or click "Load sample gate" before downloading the schematic PNG.',
        kind: 'warn',
      });
      return;
    }
    const c = cutListCanvasRef.current;
    if (!c) return;
    drawMaterialCutListSchematic(c, config);
    c.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(
        blob,
        `rays-ironworks-${config.piece}-material-cut-list-schematic.png`,
      );
      setStatus({
        text: 'Material Cut List & Assembly Schematic saved as PNG.',
        kind: 'ok',
      });
    }, 'image/png');
  };

  const handleDownloadCutListPdf = () => {
    if (!config.hasPiece) {
      setStatus({
        text: 'No pieces yet. Select a piece type or click "Load sample gate" before downloading the cut list PDF.',
        kind: 'warn',
      });
      return;
    }
    const c = cutListCanvasRef.current;
    if (!c) return;
    drawMaterialCutListSchematic(c, config);
    const blob = generateCanvasPdfBlob(
      c,
      `Ray's Ironworks - Material Cut List & Schematic (${PIECES[config.piece].label})`,
    );
    downloadBlob(
      blob,
      `rays-ironworks-${config.piece}-material-cut-list.pdf`,
    );
    setStatus({
      text: 'Material Cut List & Assembly Schematic saved as PDF.',
      kind: 'ok',
    });
  };

  // "Start a quote" from a drawing inside the studio. When the drawing
  // matches the piece being configured, the quote carries the live
  // dimensions; otherwise it says plainly the measurements are still to
  // confirm with Ray — never a configured size on another piece's drawing.
  const handleDrawingsStartQuote = (quoteType: string) => {
    const spec = DRAWING_SPECS.find((s) => s.quoteType === quoteType);
    const matchesPiece =
      Boolean(config.hasPiece) &&
      spec?.id === PIECE_TO_DRAWING_TAB[config.piece];
    onUseInQuote({
      quoteType,
      size:
        matchesPiece && config.hasPiece
          ? dimsText(config)
          : 'To measure — see drawing',
      descriptionLine: matchesPiece
        ? `Configured in the 3D studio: ${describeConfig(config)}.`
        : `From the ${spec?.title ?? 'technical'} drawing — measurements to confirm with Ray.`,
    });
  };

  const handleDownloadCutListCsv = () => {
    const hasPlasmaRows = plasmaCutEnabled && Boolean(plasmaAnalysis);
    if (!config.hasPiece && !hasPlasmaRows) {
      setStatus({
        text: 'No pieces yet. Select a piece type or click "Load sample gate" before exporting the cut list CSV.',
        kind: 'warn',
      });
      return;
    }
    const escapeCsv = (val: string) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const headers = [
      'Tag',
      'Category',
      'Component',
      'Stock / Specification',
      'Qty',
      'Cut Length / Size',
      'Total Measure',
      'Shop Notes',
    ];
    const rows = detailedCutList.items.map((item) =>
      [
        item.tag,
        item.category,
        item.part,
        item.stockProfile,
        item.qty,
        item.cutLength,
        item.totalMeasure,
        item.notes,
      ]
        .map(escapeCsv)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const pieceSlug = config.hasPiece ? config.piece : 'plasma-plate';
    downloadBlob(blob, `rays-ironworks-${pieceSlug}-material-cut-list.csv`);
    setStatus({
      text: `Exported ${detailedCutList.items.length} itemized cut list rows as CSV.`,
      kind: 'ok',
    });
  };

  return (
    <div className="bg-[#1c1c1f] border border-[#2a2a2e] rounded-xl p-4 sm:p-6 mt-7 relative">
      {/* Slim Floating "Show menus" restore pill when retracted on non-canvas panes (Deskew / Submittal / Drawing Description / Tooling) */}
      {menusHidden &&
        (isDeskewView || isSubmittalView || isDrawingDescriptionView || isToolingView) && (
        <button
          type="button"
          onClick={() => setMenusHidden(false)}
          aria-label="Show menus (or press H)"
          title="Show menus and docks (Shortcut: H)"
          className="no-print pointer-events-auto sticky top-3 left-3 z-[60] mb-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e8a317] hover:bg-[#f5b93a] text-[#141210] font-bold text-xs shadow-lg border border-[#141210]/40 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Show menus</span>
          <span className="px-1.5 py-0.5 rounded bg-[#141210]/15 font-mono text-[10px]">
            H
          </span>
        </button>
      )}

      {/* AEROFORGE-STYLE TWO-ROW COMMAND SHELL — Collapses smoothly upward via "Hide menus" or H key without unmounting 3D scene */}
      <div
        className={`no-print -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 bg-[#101012] border-[#c9883d] rounded-t-xl transition-all duration-200 ${
          menusHidden
            ? 'max-h-0 opacity-0 overflow-hidden border-b-0 pointer-events-none'
            : 'border-b-2 opacity-100'
        }`}
      >
        {/* ROW 1: Top Menu Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[#2a2a2e]">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="px-2.5 py-1 rounded-md bg-[#c9883d] text-[#141210] font-bold text-xs tracking-[0.04em] whitespace-nowrap">
              RAY&apos;S IRONWORKS · STUDIO NEXT
            </span>
            <div>
              <h3 className="text-lg sm:text-xl text-[#f2efe8] m-0 leading-tight">
                Design Studio — Live 3D Portal &amp; Fabrication CAD
              </h3>
              <p className="text-[11px] text-[#a8a29a] m-0">
                Every control one tap away · Configure, stage on site photo, deskew, export &amp; submittal
              </p>
            </div>
          </div>

          {/* Top Menu Action Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleGate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#c9883d] bg-[#1c1a16] hover:bg-[#c9883d] hover:text-[#141210] text-[#e8a317] font-semibold text-xs transition-colors cursor-pointer shadow-sm whitespace-nowrap"
              title="Load default 10 ft x 6 ft gate in 3D, 2D Blueprint, and Isometric views"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Load sample gate
            </button>
            {config.hasPiece && (
              <button
                type="button"
                onClick={handleClearToEmptySpace}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#3a3a40] bg-[#141416] hover:border-[#f87171] hover:text-[#fca5a5] text-[#cfc9bf] font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
                title="Clear piece and start with empty space in all views"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Empty space
              </button>
            )}
            <span
              className="inline-flex items-center px-3 py-2 rounded-lg border border-dashed border-[#e8a317]/70 bg-[#1c1a16] text-[#e8a317] text-xs font-semibold whitespace-nowrap tabular-nums"
              title="Current piece and size"
            >
              {config.hasPiece
                ? `${PIECES[config.piece].label} · ${formatFeetInches(config.width)} × ${formatFeetInches(config.height)}`
                : 'Empty workspace'}
            </span>
            <button
              type="button"
              onClick={() => setMenusHidden(true)}
              aria-label="Hide menus (shortcut H)"
              title="Retract nav bars and docks so the 3D viewport expands (Shortcut: H)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#3a3a40] bg-[#18181b] hover:border-[#e8a317] text-[#f2efe8] font-semibold text-xs cursor-pointer whitespace-nowrap"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#e8a317]" aria-hidden="true" />
              Hide menus
              <span className="px-1 py-0.5 rounded bg-[#27272a] font-mono text-[10px] text-[#cfc9bf]">
                H
              </span>
            </button>
          </div>
        </div>

        {/* Live Engineering Telemetry Strip (Prototype Row 2 Telemetry) */}
        <div className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-2 bg-[#141418] border-b border-[#2a2a2e] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.06em] text-[#a8a29a] font-semibold">
              Swing Test
            </span>
            <input
              type="range"
              aria-label="Gate leaf swing test angle"
              min={0}
              max={110}
              step={1}
              value={swingDeg}
              onChange={(e) => setSwingDeg(+e.target.value)}
              className="w-24 accent-[#e8a317] cursor-pointer"
            />
            <span className="tabular-nums font-semibold text-[#e8a317] w-9">
              {swingDeg}°
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.06em] text-[#a8a29a] font-semibold">
              Explode
            </span>
            <input
              type="range"
              aria-label="Explode assembly view"
              min={0}
              max={100}
              step={1}
              value={explodePct}
              onChange={(e) => setExplodePct(+e.target.value)}
              className="w-24 accent-[#e8a317] cursor-pointer"
            />
            <span className="tabular-nums font-semibold text-[#e8a317] w-9">
              {explodePct}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto text-[11px] tabular-nums">
            <span className="px-2 py-0.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#e2ded5]">
              Steel est. <strong>{Math.round(engMetrics.totalWtLbs)} lbs</strong> (Leaf ~
              {Math.round(engMetrics.perLeafWtLbs)} lbs)
            </span>
            <span
              className={`px-2 py-0.5 rounded border font-semibold ${
                engMetrics.ircPass
                  ? 'bg-[#052e16] border-[#166534] text-[#86efac]'
                  : 'bg-[#451a03] border-[#b45309] text-[#fcd34d]'
              }`}
              title="Concept estimate based on configurable bar spacing"
            >
              IRC 4&Prime; Gap est.:{' '}
              {picketStats.supportsPickets
                ? `${engMetrics.picketClearGapIn.toFixed(2)}" ${engMetrics.ircPass ? 'PASS' : 'CHECK'}`
                : 'N/A'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#7dd3fc]">
              Hinge est.:{' '}
              {engMetrics.perLeafWtLbs > 180 ? 'Heavy-Duty Weld-On' : 'Standard Barrel'}
            </span>
            {artPortalEnabled && (
              <span
                className={`px-2 py-0.5 rounded border font-semibold ${
                  artPortalThinWarn
                    ? 'bg-[#451a03] border-[#f59e0b] text-[#fcd34d]'
                    : 'bg-[#0c1c30] border-[#38bdf8]/50 text-[#7dd3fc]'
                }`}
              >
                Plasma Web: {artPortalThinWarn ? 'Thin Web Alert' : 'OK'}
              </span>
            )}
          </div>
        </div>

        {/* ROW 2: Primary 3 Panes + All Studio Workspace Tabs */}
        <nav
          className="flex gap-2 overflow-x-auto px-4 sm:px-6 py-2"
          role="tablist"
          aria-label="Design studio tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === '3d'}
            onClick={() => setStudioTab('3d')}
            className={`font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === '3d'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            3D Live Portal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'deskew'}
            onClick={() => setStudioTab('deskew')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'deskew'
                ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8] font-semibold'
                : 'bg-[#141416] text-[#7dd3fc] border-[#38bdf8]/40 hover:border-[#38bdf8] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Photo Deskew &amp; Calibrate
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'submittal'}
            onClick={() => setStudioTab('submittal')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'submittal'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#e8a317] border-[#c9883d]/45 hover:border-[#e8a317]'
            }`}
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Technical Drawings &amp; Spec
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'drawing-description'}
            onClick={() => setStudioTab('drawing-description')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'drawing-description'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#e2ded5] border-[#c9883d]/45 hover:border-[#e8a317]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Drawing Description
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === '2d'}
            onClick={() => setStudioTab('2d')}
            className={`font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === '2d'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            2D Blueprint
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'sign'}
            onClick={() => setStudioTab('sign')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'sign'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Lettering
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'isometric'}
            onClick={() => setStudioTab('isometric')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'isometric'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Isometric Blueprint View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'color'}
            onClick={() => setStudioTab('color')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'color'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            Color
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'pickets'}
            onClick={() => setStudioTab('pickets')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'pickets'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
            Pickets
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'cutlist'}
            onClick={() => setStudioTab('cutlist')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'cutlist'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            Material Cut List
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'drawings'}
            onClick={() => setStudioTab('drawings')}
            className={`inline-flex items-center gap-1.5 font-display uppercase tracking-[0.06em] text-sm px-3.5 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              studioTab === 'drawings'
                ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
            Drawings
          </button>
        </nav>

        {/* ROW 3: Tools Drop-Down Menu System (Measure | Draw | Fabricate | Support) */}
        <div
          ref={toolsBarRef}
          className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-2 bg-[#141418] border-t border-[#2a2a2e] relative"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#e8a317] mr-1">
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            Tools
          </span>

          {/* 1. Measure Drop-Down */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openToolDropdown === 'measure'}
              onClick={() =>
                setOpenToolDropdown((cur) => (cur === 'measure' ? null : 'measure'))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                openToolDropdown === 'measure' || activeMeasureTool !== null
                  ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                  : 'bg-[#18181b] text-[#e2ded5] border-[#2a2a2e] hover:border-[#c9883d]'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
              Measure
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openToolDropdown === 'measure' && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1 w-60 rounded-lg border border-[#3f3f46] bg-[#101014] shadow-2xl p-1.5 z-[70] space-y-0.5"
              >
                {(
                  [
                    { id: 'tape', label: 'Tape Measure', sub: '3D point-to-point (in + mm)' },
                    { id: 'calipers', label: 'Calipers', sub: 'Stock & bar check (in + mm)' },
                    { id: 'angle', label: 'Angle Finder', sub: 'Miters, bevels & pitch (°)' },
                    { id: 'level', label: 'Level', sub: 'Plumb & grade tilt check' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveMeasureTool(item.id);
                      if (item.id === 'tape') {
                        setInteractionMode('measure');
                      }
                      if (!is3DViewportActive && !is2DView && !isTechView) {
                        setStudioTab('3d');
                      }
                      setOpenToolDropdown(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                      activeMeasureTool === item.id
                        ? 'bg-[#c9883d]/25 text-[#e8a317] font-semibold'
                        : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[10px] text-[#a8a29a]">{item.sub}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Draw Drop-Down */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openToolDropdown === 'draw'}
              onClick={() =>
                setOpenToolDropdown((cur) => (cur === 'draw' ? null : 'draw'))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                openToolDropdown === 'draw' || activeDrawTool !== null
                  ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                  : 'bg-[#18181b] text-[#e2ded5] border-[#2a2a2e] hover:border-[#c9883d]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Draw
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openToolDropdown === 'draw' && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1 w-64 rounded-lg border border-[#3f3f46] bg-[#101014] shadow-2xl p-1.5 z-[70] space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setStudioTab('drawing-description');
                    setOpenToolDropdown(null);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                    studioTab === 'drawing-description'
                      ? 'bg-[#c9883d]/25 text-[#e8a317] font-semibold'
                      : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                  }`}
                >
                  <div className="font-semibold">Drawing Description</div>
                  <div className="text-[10px] text-[#a8a29a]">
                    Finished elevation, spec block, trust &amp; revisions
                  </div>
                </button>
                {(
                  [
                    { id: 'dimension', label: 'Dimension', sub: 'Opening & diagonal callouts' },
                    { id: 'section', label: 'Section View', sub: 'Post embed & ground clearance' },
                    { id: 'detail', label: 'Detail View', sub: 'Corner miter & weld detail' },
                    { id: 'titleblock', label: 'Title Block', sub: 'Job name, drawing # & rev' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveDrawTool(item.id);
                      setStudioTab('submittal');
                      setOpenToolDropdown(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                      activeDrawTool === item.id
                        ? 'bg-[#c9883d]/25 text-[#e8a317] font-semibold'
                        : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[10px] text-[#a8a29a]">{item.sub}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3. Fabricate Drop-Down */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openToolDropdown === 'fabricate'}
              onClick={() =>
                setOpenToolDropdown((cur) => (cur === 'fabricate' ? null : 'fabricate'))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                openToolDropdown === 'fabricate' || activeFabricateTool !== null
                  ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                  : 'bg-[#18181b] text-[#e2ded5] border-[#2a2a2e] hover:border-[#c9883d]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              Fabricate
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openToolDropdown === 'fabricate' && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1 w-64 rounded-lg border border-[#3f3f46] bg-[#101014] shadow-2xl p-1.5 z-[70] space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActiveFabricateTool('plasma-cut');
                    setPlasmaCutEnabled(true);
                    if (!is3DViewportActive) setStudioTab('3d');
                    setOpenToolDropdown(null);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                    activeFabricateTool === 'plasma-cut'
                      ? 'bg-[#c9883d]/25 text-[#e8a317] font-semibold'
                      : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                  }`}
                >
                  <div className="font-semibold">Plasma Cut</div>
                  <div className="text-[10px] text-[#a8a29a]">
                    TYPE + UPLOAD 3D extruded steel cutout
                  </div>
                </button>
                {(
                  [
                    { id: 'weld', label: 'Weld', sub: 'MIG/TIG settings & AWS spec check' },
                    { id: 'grind', label: 'Grind', sub: 'Blend welds, flap discs & finish' },
                    { id: 'drill', label: 'Drill', sub: 'Hole prep, RPM & cutter rack' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveFabricateTool(item.id);
                      if (!is3DViewportActive) setStudioTab('3d');
                      setOpenToolDropdown(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                      activeFabricateTool === item.id
                        ? 'bg-[#c9883d]/25 text-[#e8a317] font-semibold'
                        : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[10px] text-[#a8a29a]">{item.sub}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4. Support Drop-Down */}
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openToolDropdown === 'support'}
              onClick={() =>
                setOpenToolDropdown((cur) => (cur === 'support' ? null : 'support'))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                openToolDropdown === 'support' || studioTab === 'tooling'
                  ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8]'
                  : 'bg-[#18181b] text-[#7dd3fc] border-[#38bdf8]/40 hover:border-[#38bdf8]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              Support
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openToolDropdown === 'support' && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1 w-60 rounded-lg border border-[#3f3f46] bg-[#101014] shadow-2xl p-1.5 z-[70] space-y-0.5"
              >
                {(
                  [
                    {
                      id: 'tooling',
                      label: 'Tooling Lessons',
                      sub: '12 topics · 26 shop lessons & buy order',
                    },
                    {
                      id: 'shooting-guide',
                      label: 'Shooting Guide',
                      sub: 'Site photo & calibration guide',
                    },
                    {
                      id: 'help',
                      label: 'Help',
                      sub: 'Shortcuts, tools & honesty rules',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSupportFocusMode(item.id);
                      setStudioTab('tooling');
                      setOpenToolDropdown(null);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                      studioTab === 'tooling' && supportFocusMode === item.id
                        ? 'bg-[#38bdf8]/20 text-[#7dd3fc] font-semibold'
                        : 'text-[#e2ded5] hover:bg-[#1f1f24]'
                    }`}
                  >
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[10px] text-[#a8a29a]">{item.sub}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {plasmaCutEnabled && (
            <span className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1c1a16] border border-[#c9883d]/60 text-[11px] text-[#e8a317]">
              <span>
                Plasma Cut Active: {plasmaPlateWIn}&quot;×{plasmaPlateHIn}&quot;
              </span>
              <button
                type="button"
                onClick={() => setActiveFabricateTool('plasma-cut')}
                className="underline text-[#7dd3fc] bg-transparent border-0 p-0 text-[11px] cursor-pointer"
              >
                Edit
              </button>
            </span>
          )}
        </div>
      </div>

      {/* Studio intro — plain description under the shell */}
      {!menusHidden && (
        <p className="no-print text-sm sm:text-base text-[#cfc9bf] mt-4 mb-0 max-w-3xl">
          Configure a gate, railing, sculpture base, sign frame, or patio cover frame. Stage your piece over a site photo, live camera, or any of Ray&apos;s 23 real portfolio photos, test gate leaf swing, run 4-point perspective deskew before scale calibration, or export DXF, STL, PDF cut sheets, and printable multi-model shop drawings.
        </p>
      )}

      {/* Piece Type Selector Bar */}
      {!menusHidden && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 py-4 border-b border-[#2a2a2e]">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Piece type"
          >
            {PIECE_ORDER.map((key) => {
              const active = Boolean(config.hasPiece && config.piece === key);
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handlePieceChange(key)}
                  className={`font-display uppercase tracking-[0.06em] text-sm px-4 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#c9883d] text-[#141210] border-[#c9883d] font-semibold'
                      : 'bg-[#141416] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60 hover:text-[#f2efe8]'
                  }`}
                >
                  {PIECES[key].label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Technical Drawing Bar — Placed Directly Under Piece-Type Selector Bar */}
      {!menusHidden && (
        <div
          className="no-print flex flex-wrap items-center justify-between gap-2 py-3 border-b border-[#2a2a2e]"
          role="tablist"
          aria-label="Technical Drawing sheet"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={studioTab === 'technical'}
              onClick={() =>
                setStudioTab((cur) => (cur === 'technical' ? '3d' : 'technical'))
              }
              className={`inline-flex items-center gap-2 font-display uppercase tracking-[0.08em] text-sm px-4 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'technical'
                  ? 'bg-[#e8a317] text-[#141210] border-[#e8a317] font-bold'
                  : 'bg-[#141416] text-[#e8a317] border-[#c9883d]/60 hover:border-[#e8a317]'
              }`}
            >
              <Ruler className="w-4 h-4 shrink-0" aria-hidden="true" />
              Technical Drawing
            </button>
            <button
              type="button"
              onClick={() =>
                setStudioTab((cur) => (cur === 'submittal' ? '3d' : 'submittal'))
              }
              className={`inline-flex items-center gap-2 font-display uppercase tracking-[0.08em] text-sm px-4 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'submittal'
                  ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8] font-bold'
                  : 'bg-[#141416] text-[#7dd3fc] border-[#38bdf8]/40 hover:border-[#38bdf8]'
              }`}
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              Printable Multi-Model Spec Sheet
            </button>
            <button
              type="button"
              onClick={() =>
                setStudioTab((cur) =>
                  cur === 'drawing-description' ? '3d' : 'drawing-description',
                )
              }
              className={`inline-flex items-center gap-2 font-display uppercase tracking-[0.08em] text-sm px-4 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                studioTab === 'drawing-description'
                  ? 'bg-[#e8a317] text-[#141210] border-[#e8a317] font-bold'
                  : 'bg-[#141416] text-[#f2efe8] border-[#c9883d]/45 hover:border-[#e8a317]'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              Drawing Description
            </button>
            <span className="text-xs text-[#a8a29a] tabular-nums">
              Live Front Elevation · {formatFeetInches(config.width)} ×{' '}
              {formatFeetInches(config.height)}
              {picketStats.supportsPickets
                ? ` · ${picketStats.totalPickets} pickets @ ${config.picketSpacing}" O.C.`
                : ''}
              {picketStats.totalAccents > 0
                ? ` · Knuckles: ${picketStats.accentCounts.knuckle}, Emblems: ${picketStats.accentCounts.emblem}, Leaves: ${picketStats.accentCounts.leaf}`
                : ''}
            </span>
          </div>
          {(studioTab === 'technical' ||
            studioTab === 'deskew' ||
            studioTab === 'submittal' ||
            studioTab === 'drawing-description') && (
            <button
              type="button"
              onClick={() => setStudioTab('3d')}
              className="text-xs text-[#cfc9bf] hover:text-[#e8a317] px-2.5 py-1 rounded border border-[#2a2a2e] bg-[#141416] cursor-pointer"
            >
              Back to 3D Live Portal
            </button>
          )}
        </div>
      )}

      {/* Incoming Shared Cut File Banner when opened via #cut= link */}
      {initialCutShare && !sharedBannerDismissed && (
        <div className="mt-4 bg-[#1a1409] border border-[#e8a317] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-display uppercase tracking-[0.14em] text-xs text-[#e8a317] m-0">
              Shared Cut File Opened
            </p>
            <p className="text-sm text-[#f2efe8] m-0 mt-0.5">
              This link loaded a configured {PIECES[config.piece].label} for a{' '}
              <strong>{initialCutShare.format.toUpperCase()}</strong> cut download.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadByFormat(initialCutShare.format)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#e8a317] hover:bg-[#c9883d] text-[#141210] font-bold text-xs cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download Shared {initialCutShare.format.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setSharedBannerDismissed(true)}
              className="px-3 py-2 rounded-lg border border-[#2a2a2e] bg-[#141416] text-xs text-[#cfc9bf] hover:text-[#f2efe8] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Upload Sample Art Studio Strip */}
      <div className="mt-4 bg-[#141416] border border-[#2a2a2e] rounded-xl p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ImagePlus
                className="w-4 h-4 text-[#e8a317] shrink-0"
                aria-hidden="true"
              />
              <h4 className="font-display uppercase tracking-[0.12em] text-xs sm:text-sm text-[#e8a317] m-0">
                Upload sample art
              </h4>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#1c1a16] border border-[#c9883d]/40 text-[#e8c97a]">
                All file types accepted
              </span>
            </div>
            <p className="text-xs text-[#cfc9bf] m-0 max-w-2xl">
              Upload photos, drawings (SVG/DXF), 3D models (STL/OBJ/GLB/GLTF/PLY/3MF/FBX),
              or any reference file (DWG/STEP/IGES/EPS/AI/PDF/DOC/TXT). Photos
              build a browser heightmap 3D relief &amp; flat plasma cut outline; 3D
              models load directly into the scene.
            </p>
            <p className="text-[11px] text-[#a8a29a] m-0">
              Honest note: the 3D relief is generated from your photo&apos;s
              brightness in the browser — it is NOT a full AI image-to-3D
              reconstruction. True AI image-to-3D is a future step, not part of
              this build.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={sampleArtInputRef}
              type="file"
              onChange={handleStudioFileUpload}
              className="hidden"
              id="studio-sample-art-input"
            />
            <button
              type="button"
              disabled={uploadingSampleArt}
              onClick={() => sampleArtInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#c9883d]/70 bg-[#1c1a16] hover:border-[#e8a317] text-xs sm:text-sm font-semibold text-[#e8a317] cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              {uploadingSampleArt ? 'Processing…' : 'Upload sample art'}
            </button>
            <button
              type="button"
              onClick={() => setPortfolioModalTarget('sample-art')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#38bdf8]/50 bg-[#0d1829] hover:border-[#38bdf8] text-xs sm:text-sm font-semibold text-[#7dd3fc] cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
              Choose from my portfolio
            </button>
            {config.sampleArt && (
              <button
                type="button"
                onClick={clearSampleArt}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2a2a2e] bg-[#1c1c1f] hover:border-[#c9883d] text-xs text-[#cfc9bf] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Remove
              </button>
            )}
          </div>
        </div>

        {config.sampleArt && (
          <div className="mt-3.5 pt-3.5 border-t border-[#2a2a2e] flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            {config.sampleArt.previewUrl &&
            (config.sampleArt.kind === 'photo' || config.sampleArt.kind === 'svg') ? (
              <img
                src={config.sampleArt.previewUrl}
                alt={`Uploaded sample art reference: ${config.sampleArt.fileName}`}
                referrerPolicy="no-referrer"
                className="w-24 h-24 object-contain rounded-lg border border-[#2a2a2e] bg-[#101012] p-1 shrink-0"
              />
            ) : (
              <div className="w-24 h-24 rounded-lg border border-[#2a2a2e] bg-[#101012] flex flex-col items-center justify-center text-center p-2 shrink-0">
                <FileText
                  className="w-6 h-6 text-[#e8a317] mb-1"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-mono uppercase text-[#cfc9bf]">
                  {config.sampleArt.fileExt || config.sampleArt.kind}
                </span>
              </div>
            )}

            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[#f2efe8] truncate">
                  {config.sampleArt.fileName}
                </span>
                <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-[#1c1c1f] border border-[#2a2a2e] text-[#c9883d]">
                  {config.sampleArt.kind === 'photo'
                    ? 'Photo reference + heightmap'
                    : config.sampleArt.kind === 'model3d'
                      ? `3D model (${(config.sampleArt.fileExt || '').toUpperCase()})`
                      : config.sampleArt.kind === 'reference'
                        ? 'Reference file'
                        : `${config.sampleArt.kind.toUpperCase()} drawing`}
                </span>
                {config.sampleArt.needsConversion && (
                  <span className="text-[11px] text-[#e8c97a]">
                    stored as a reference — needs conversion to use in the model
                  </span>
                )}
                {config.sampleArt.downloadUrl && (
                  <a
                    href={config.sampleArt.downloadUrl}
                    download={config.sampleArt.fileName}
                    className="inline-flex items-center gap-1 text-[11px] text-[#e8a317] underline underline-offset-2"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Download
                  </a>
                )}
                {config.sampleArt.cutSegments &&
                  config.sampleArt.cutSegments.length > 0 && (
                    <span className="text-[11px] text-[#a8a29a]">
                      {config.sampleArt.cutSegments.length} cut-outline segments
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-[#d5cfc5]">
                {config.sampleArt.heightmap && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.sampleArt.showRelief3D}
                      onChange={(e) =>
                        setConfig((prev) =>
                          prev.sampleArt
                            ? {
                                ...prev,
                                sampleArt: {
                                  ...prev.sampleArt,
                                  showRelief3D: e.target.checked,
                                },
                              }
                            : prev,
                        )
                      }
                      className="w-4 h-4 accent-[#c9883d]"
                    />
                    <Layers
                      className="w-3.5 h-3.5 text-[#c9883d]"
                      aria-hidden="true"
                    />
                    3D relief heightmap in model (from photo brightness)
                  </label>
                )}

                {config.sampleArt.cutSegments &&
                  config.sampleArt.cutSegments.length > 0 && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.sampleArt.useOutlineCut}
                        onChange={(e) =>
                          setConfig((prev) =>
                            prev.sampleArt
                              ? {
                                  ...prev,
                                  sampleArt: {
                                    ...prev.sampleArt,
                                    useOutlineCut: e.target.checked,
                                  },
                                }
                              : prev,
                          )
                        }
                        className="w-4 h-4 accent-[#c9883d]"
                      />
                      Flat plasma cut-pattern outline (3D / 2D Blueprint / DXF)
                    </label>
                  )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Color Studio Sub-Panel (keeps 3D canvas live right below) */}
      {studioTab === 'color' && (
        <div className="mt-4 bg-[#141416] border border-[#c9883d]/45 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display uppercase tracking-[0.12em] text-sm text-[#e8a317] m-0">
                Color &amp; Finish Studio — Touch-to-Color
              </h4>
              <p className="text-xs sm:text-sm text-[#cfc9bf] m-0 mt-0.5">
                Tap a part directly in the 3D view or choose an area below, then
                pick a color from the gradient scale or swatches. Only that area
                changes color while keeping realistic surface texture.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetSelectedArea}
                className="px-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#1c1c1f] text-xs font-semibold text-[#e8a317] hover:border-[#e8a317] cursor-pointer"
              >
                Reset Area
              </button>
              <button
                type="button"
                disabled={!config.customColor && !hasAnyAreaColors}
                onClick={handleResetAllColors}
                className="px-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#1c1c1f] text-xs font-semibold text-[#cfc9bf] hover:border-[#e8a317] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer"
              >
                Reset All Colors
              </button>
            </div>
          </div>

          {/* Target Part Selector Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedColorTarget('whole')}
              className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                selectedColorTarget === 'whole'
                  ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                  : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf]'
              }`}
            >
              Whole Piece
            </button>
            {PART_AREAS.map((area) => {
              const areaHex = config.areaColors[area];
              const active = selectedColorTarget === area;
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => setSelectedColorTarget(area)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                    active
                      ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                      : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#c9883d]/60'
                  }`}
                >
                  {areaHex && (
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/30"
                      style={{ backgroundColor: areaHex }}
                      aria-hidden="true"
                    />
                  )}
                  {PART_AREA_LABELS[area]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Gradient Scale + Finish Presets */}
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs text-[#cfc9bf] mb-1.5">
                  <span>
                    Target:{' '}
                    <strong className="text-[#f2efe8]">
                      {selectedColorTarget === 'whole'
                        ? 'Whole Piece'
                        : PART_AREA_LABELS[selectedColorTarget]}
                    </strong>
                  </span>
                  <span className="font-mono text-[#e8a317]">
                    {activeTargetHex.toUpperCase()}
                  </span>
                </div>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Color gradient scale"
                  aria-valuetext={activeTargetHex}
                  onClick={handleGradientScaleClick}
                  onMouseMove={(e) => {
                    if (e.buttons === 1) handleGradientScaleClick(e);
                  }}
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(255,255,255,0.45), rgba(0,0,0,0.45)), linear-gradient(to right, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #5856d6, #af52de, #ff2d55, #ff3b30)',
                  }}
                  className="w-full h-24 rounded-lg border border-[#2a2a2e] cursor-crosshair relative"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2.5">
                  <label className="text-xs text-[#a8a29a] flex flex-col gap-1">
                    Saturation ({gradientSat}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={gradientSat}
                      onChange={(e) =>
                        applyGradientColor(
                          gradientHue,
                          +e.target.value,
                          gradientLight,
                        )
                      }
                      className="w-full accent-[#c9883d]"
                    />
                  </label>
                  <label className="text-xs text-[#a8a29a] flex flex-col gap-1">
                    Lightness ({gradientLight}%)
                    <input
                      type="range"
                      min={8}
                      max={88}
                      value={gradientLight}
                      onChange={(e) =>
                        applyGradientColor(
                          gradientHue,
                          gradientSat,
                          +e.target.value,
                        )
                      }
                      className="w-full accent-[#c9883d]"
                    />
                  </label>
                </div>
              </div>

              <div>
                <span className="block text-xs text-[#a8a29a] mb-1.5">
                  Shop Finishes
                </span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(FINISHES) as FinishType[]).map((key) => {
                    const active = !config.customColor && config.finish === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            finish: key,
                            customColor: null,
                          }))
                        }
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs cursor-pointer ${
                          active
                            ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                            : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#c9883d]/60'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20"
                          style={{ backgroundColor: FINISHES[key].swatch }}
                          aria-hidden="true"
                        />
                        {FINISHES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Square Swatch Selector Grid */}
            <div>
              <span className="block text-xs text-[#a8a29a] mb-2">
                Square Swatch Selector Grid
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
                {CUSTOM_COLOR_SWATCHES.map((sw) => {
                  const active =
                    activeTargetHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={`${sw.label} (${sw.hex})`}
                      onClick={() => applyColorHex(sw.hex)}
                      className={`group flex flex-col items-center gap-1 p-1.5 rounded-md border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#e8a317] bg-[#242018]'
                          : 'border-[#2a2a2e] bg-[#101012] hover:border-[#c9883d]/70'
                      }`}
                    >
                      <span
                        className="w-full h-8 rounded-sm border border-white/20"
                        style={{ backgroundColor: sw.hex }}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] text-[#cfc9bf] truncate w-full text-center">
                        {sw.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pickets Studio Sub-Panel (keeps 3D canvas live right below) */}
      {studioTab === 'pickets' && (
        <div className="mt-4 bg-[#141416] border border-[#c9883d]/45 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display uppercase tracking-[0.12em] text-sm text-[#e8a317] m-0">
                Pickets, Infill Pattern, Scrollwork &amp; Leaf Selection
              </h4>
              <p className="text-xs sm:text-sm text-[#cfc9bf] m-0 mt-0.5">
                Choose base style, scrollwork form, King / Coast / PDM infill
                pattern, picket size &amp; design, and multi-select King
                Architectural &amp; IMS forged leaves — previews live in 3D,
                2D Blueprint, DXF, and Bill of Materials.
              </p>
            </div>
            {!isGateOrRailing && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#e8c97a]">
                  Switch to Gate or Railing for infill &amp; pickets:
                </span>
                <button
                  type="button"
                  onClick={() => handlePieceChange('gate')}
                  className="px-3 py-1.5 rounded-md bg-[#c9883d] text-[#141210] text-xs font-bold cursor-pointer"
                >
                  Switch to Gate
                </button>
                <button
                  type="button"
                  onClick={() => handlePieceChange('railing')}
                  className="px-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#1c1c1f] text-[#f2efe8] text-xs font-semibold cursor-pointer"
                >
                  Railing
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PICKET_STYLES.map((st) => {
                  const active = config.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={!isGateOrRailing}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          style: st.id,
                          infillPattern:
                            st.id === 'horizontal'
                              ? 'horizontal-bars'
                              : st.id === 'solid'
                                ? 'solid-panel'
                                : st.id === 'scroll'
                                  ? 'scroll-panel'
                                  : prev.infillPattern === 'horizontal-bars' ||
                                      prev.infillPattern === 'solid-panel' ||
                                      prev.infillPattern === 'scroll-panel'
                                    ? 'vertical-pickets'
                                    : prev.infillPattern,
                        }))
                      }
                      className={`p-3 rounded-lg border text-left cursor-pointer disabled:opacity-45 transition-colors ${
                        active && isGateOrRailing
                          ? 'border-[#e8a317] bg-[#242018] text-[#f2efe8]'
                          : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#c9883d]/60'
                      }`}
                    >
                      <div className="font-semibold text-sm text-[#f2efe8]">
                        {st.label}
                      </div>
                      <div className="text-xs text-[#a8a29a] mt-0.5">
                        {st.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Metalwork Design Dropdowns: Scrollwork, Infill, Picket Size, Picket Design */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#101012] border border-[#2a2a2e] rounded-lg p-3">
                <div>
                  <label
                    htmlFor="tab-scroll-style"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Scrollwork
                  </label>
                  <select
                    id="tab-scroll-style"
                    value={config.scrollStyle}
                    onChange={(e) =>
                      handleScrollStyleChange(e.target.value as ScrollStyleType)
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                  >
                    {SCROLL_STYLES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tab-infill-pattern"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Infill pattern (King / Coast / PDM)
                  </label>
                  <select
                    id="tab-infill-pattern"
                    disabled={!isGateOrRailing}
                    value={config.infillPattern}
                    onChange={(e) =>
                      handleInfillPatternChange(
                        e.target.value as InfillPatternType,
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs disabled:opacity-45"
                  >
                    {INFILL_PATTERNS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tab-picket-size"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Picket size
                  </label>
                  <select
                    id="tab-picket-size"
                    disabled={!isGateOrRailing}
                    value={config.picketSize}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        picketSize: e.target.value as PicketSizeId,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs disabled:opacity-45"
                  >
                    {PICKET_SIZES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tab-picket-style"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Picket design
                  </label>
                  <select
                    id="tab-picket-style"
                    disabled={!isGateOrRailing}
                    value={config.picketStyle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        picketStyle: e.target.value as PicketStyleType,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs disabled:opacity-45"
                  >
                    {PICKET_FORM_STYLES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Select Leaf Catalog (King Architectural Ornamental Steels + IMS) */}
              <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display uppercase tracking-[0.1em] text-[11px] text-[#e8a317]">
                      Leaf Section — King Architectural &amp; IMS (Multi-Select)
                    </span>
                    <p className="text-[11px] text-[#a8a29a] m-0">
                      Select one or multiple stamped, forged, or cast leaves from King Architectural Ornamental Steels &amp; Industrial Metal Supply (IMS).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#e8c97a]">
                      {config.selectedLeaves.length} selected
                    </span>
                    {config.selectedLeaves.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearCatalogLeaves}
                        className="text-[11px] px-2 py-0.5 rounded border border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] hover:text-[#e8a317] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#c9883d] uppercase tracking-[0.06em]">
                      King Architectural Ornamental Steels
                    </div>
                    <div className="grid grid-cols-1 gap-1 max-h-40 overflow-y-auto pr-1">
                      {kingLeaves.map((leaf) => {
                        const checked = config.selectedLeaves.includes(leaf.id);
                        return (
                          <label
                            key={leaf.id}
                            className={`flex items-start gap-2 px-2 py-1 rounded border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#e8a317]/70 bg-[#242018] text-[#f2efe8]'
                                : 'border-[#2a2a2e]/70 bg-[#141417] text-[#cfc9bf] hover:border-[#c9883d]/45'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleCatalogLeaf(leaf.id)}
                              className="w-3.5 h-3.5 mt-0.5 accent-[#c9883d]"
                            />
                            <span className="leading-tight">
                              <span className="block font-medium">
                                {leaf.label}
                              </span>
                              <span className="block text-[10px] text-[#a8a29a]">
                                {leaf.spec}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#c9883d] uppercase tracking-[0.06em]">
                      IMS (Industrial Metal Supply)
                    </div>
                    <div className="grid grid-cols-1 gap-1 max-h-40 overflow-y-auto pr-1">
                      {imsLeaves.map((leaf) => {
                        const checked = config.selectedLeaves.includes(leaf.id);
                        return (
                          <label
                            key={leaf.id}
                            className={`flex items-start gap-2 px-2 py-1 rounded border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#e8a317]/70 bg-[#242018] text-[#f2efe8]'
                                : 'border-[#2a2a2e]/70 bg-[#141417] text-[#cfc9bf] hover:border-[#c9883d]/45'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleCatalogLeaf(leaf.id)}
                              className="w-3.5 h-3.5 mt-0.5 accent-[#c9883d]"
                            />
                            <span className="leading-tight">
                              <span className="block font-medium">
                                {leaf.label}
                              </span>
                              <span className="block text-[10px] text-[#a8a29a]">
                                {leaf.spec}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-3.5 space-y-2.5">
              <div className="flex justify-between text-sm">
                <label htmlFor="tab-picketspacing" className="text-[#cfc9bf]">
                  Picket spacing (center-to-center)
                </label>
                <span className="text-[#e8a317] font-semibold tabular-nums">
                  {config.picketSpacing} in
                </span>
              </div>
              <input
                id="tab-picketspacing"
                type="range"
                min={3}
                max={6}
                step={0.5}
                disabled={!isGateOrRailing || config.style === 'solid'}
                value={config.picketSpacing}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    picketSpacing: +e.target.value,
                  }))
                }
                className="w-full accent-[#c9883d] disabled:opacity-45"
              />
              <div className="flex flex-wrap gap-1.5">
                {[3, 3.5, 4, 4.5, 5, 6].map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={!isGateOrRailing || config.style === 'solid'}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, picketSpacing: val }))
                    }
                    className={`px-2.5 py-1 rounded border text-xs cursor-pointer disabled:opacity-45 ${
                      config.picketSpacing === val &&
                      isGateOrRailing &&
                      config.style !== 'solid'
                        ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                        : 'border-[#2a2a2e] bg-[#1c1c1f] text-[#cfc9bf]'
                    }`}
                  >
                    {val}&Prime;
                  </button>
                ))}
              </div>
              <div className="pt-2 border-t border-[#2a2a2e]/70 text-xs text-[#a8a29a] space-y-1">
                <div>
                  Active picket stock:{' '}
                  <strong className="text-[#f2efe8]">
                    {getEffectivePicketSizeLabel(config)}
                  </strong>
                </div>
                {config.selectedLeaves.length > 0 && (
                  <div>
                    Leaves attached:{' '}
                    <strong className="text-[#e8c97a]">
                      {config.selectedLeaves.length} catalog option
                      {config.selectedLeaves.length === 1 ? '' : 's'}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Sign Lettering Studio Sub-Panel (keeps 3D canvas live right below) */}
      {studioTab === 'sign' && (
        <div
          id="sign-lettering-panel"
          className="mt-4 bg-[#141416] border border-[#c9883d]/45 rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display uppercase tracking-[0.12em] text-sm text-[#e8a317] m-0 flex items-center gap-2">
                <Type className="w-4 h-4" aria-hidden="true" />
                Sign Lettering, Font Picker &amp; Free-Draw Pad
              </h4>
              <p className="text-xs sm:text-sm text-[#cfc9bf] m-0 mt-0.5">
                Customize typed lettering, pick Google/System/Computer fonts, or
                hand-draw your own lettering — updates live on the 3D piece, 2D
                Blueprint, Technical Drawing, and Isometric Blueprint View.
              </p>
            </div>

            {config.piece !== 'sign-frame' ? (
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#c9883d]/60 bg-[#1c1a16] text-xs font-semibold text-[#e8a317] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSign}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      showSign: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#c9883d]"
                />
                Mount sign plaque on {pieceSpec.label}
              </label>
            ) : (
              <span className="text-xs px-2.5 py-1 rounded bg-[#1c1a16] border border-[#c9883d]/40 text-[#e8c97a]">
                Sign Frame active — lettering shown live
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Left column: Mode Switch + Sign Wording + Searchable Font Picker */}
            <div className="space-y-3 bg-[#101012] border border-[#2a2a2e] rounded-lg p-3.5">
              {/* Explicit Typed vs Hand-drawn Switch */}
              <div>
                <span className="block text-[11px] uppercase tracking-[0.08em] text-[#a8a29a] mb-1.5">
                  Sign Lettering Mode
                </span>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="group"
                  aria-label="Sign lettering mode"
                >
                  <button
                    type="button"
                    aria-pressed={config.signLetteringMode === 'typed'}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        signLetteringMode: 'typed',
                        showSign:
                          prev.piece !== 'sign-frame' ? true : prev.showSign,
                      }))
                    }
                    className={`px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                      config.signLetteringMode === 'typed'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    Use typed lettering
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.signLetteringMode === 'hand-drawn'}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        signLetteringMode: 'hand-drawn',
                        showSign:
                          prev.piece !== 'sign-frame' ? true : prev.showSign,
                      }))
                    }
                    className={`px-3 py-2 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                      config.signLetteringMode === 'hand-drawn'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    Use hand-drawn lettering
                  </button>
                </div>
              </div>

              {/* Sign Wording Input */}
              <div>
                <label
                  htmlFor="sign-text-input"
                  className="block text-xs text-[#cfc9bf] font-semibold mb-1"
                >
                  Sign wording
                </label>
                <textarea
                  id="sign-text-input"
                  rows={2}
                  value={config.signText}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      signText: e.target.value,
                      showSign:
                        prev.piece !== 'sign-frame' ? true : prev.showSign,
                    }))
                  }
                  placeholder="Enter custom sign wording (up to 3 lines)"
                  className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                />
              </div>

              {/* Searchable Font Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="sign-font-search"
                    className="text-xs text-[#cfc9bf] font-semibold"
                  >
                    Searchable Font Picker ({filteredSignFonts.length} of{' '}
                    {allSignFonts.length} Google &amp; System fonts)
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleDetectInstalledFonts()}
                    className="px-2.5 py-1 rounded bg-[#1c1a16] border border-[#c9883d]/60 text-[11px] font-semibold text-[#e8a317] hover:border-[#e8a317] cursor-pointer whitespace-nowrap"
                  >
                    {localFontsChecked
                      ? 'System Fonts Checked'
                      : 'Detect Computer Fonts'}
                  </button>
                </div>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#a8a29a] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="sign-font-search"
                    type="text"
                    value={fontSearchQuery}
                    onChange={(e) => setFontSearchQuery(e.target.value)}
                    placeholder="Search fonts (e.g. Cinzel, Blackletter, Script, Slab, Roboto)…"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded bg-[#18181b] border border-[#2a2a2e] text-xs text-[#f2efe8] placeholder:text-[#6f6b64]"
                  />
                </div>

                {/* Live Selected Font Preview Box */}
                <div className="rounded border border-[#2a2a2e] bg-[#16191e] px-3 py-2 text-center">
                  <div className="text-[10px] uppercase tracking-[0.1em] text-[#a8a29a] mb-0.5">
                    Live Typed Preview
                  </div>
                  <div
                    style={{
                      fontFamily: config.signFont,
                      color: config.signTextColor,
                      fontSize: `${Math.max(16, Math.min(34, config.signFontSize * 0.6))}px`,
                    }}
                    className="font-bold truncate leading-tight"
                  >
                    {config.signText.trim() || 'YOUR NAME HERE'}
                  </div>
                </div>

                {/* Scrollable Font List showing each option in its own typeface */}
                <div
                  role="listbox"
                  aria-label="Sign fonts"
                  className="max-h-48 overflow-y-auto rounded border border-[#2a2a2e] bg-[#141416] divide-y divide-[#2a2a2e]/70"
                >
                  {filteredSignFonts.map((f) => {
                    const active = config.signFont === f.family;
                    return (
                      <button
                        key={`${f.category}-${f.label}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          ensureGoogleFontLoaded(f, () => {
                            setFontLoadVer((v) => v + 1);
                            sceneRef.current?.refreshSignFonts();
                          });
                          setConfig((prev) => ({
                            ...prev,
                            signFont: f.family,
                            showSign:
                              prev.piece !== 'sign-frame'
                                ? true
                                : prev.showSign,
                          }));
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#242018] text-[#e8a317]'
                            : 'text-[#f2efe8] hover:bg-[#1c1c20]'
                        }`}
                      >
                        <span
                          style={{ fontFamily: f.family }}
                          className="text-sm truncate"
                        >
                          {f.label}
                        </span>
                        <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#101012] border border-[#2a2a2e] text-[#a8a29a] shrink-0">
                          {f.category}
                        </span>
                      </button>
                    );
                  })}
                  {filteredSignFonts.length === 0 && (
                    <div className="p-3 text-xs text-[#a8a29a] text-center">
                      No matching fonts found. Try clearing your search.
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 items-center pt-1">
                  <label className="text-[11px] text-[#a8a29a] flex flex-col gap-1">
                    Letter size ({config.signFontSize}px)
                    <input
                      type="range"
                      min={16}
                      max={84}
                      value={config.signFontSize}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          signFontSize: +e.target.value,
                        }))
                      }
                      className="w-full accent-[#c9883d]"
                    />
                  </label>
                  <label className="text-[11px] text-[#a8a29a] flex items-center justify-between gap-2">
                    <span>Letter color</span>
                    <input
                      type="color"
                      value={config.signTextColor}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          signTextColor: e.target.value,
                        }))
                      }
                      className="w-10 h-7 rounded bg-transparent border border-[#2a2a2e] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Right column: Free-Draw Lettering Pad + Sign Artwork Upload */}
            <div className="space-y-3 bg-[#101012] border border-[#2a2a2e] rounded-lg p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e8a317]">
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Free-Draw Lettering Pad (pen / mouse / touch)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={config.signStrokes.length === 0}
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        signStrokes: prev.signStrokes.slice(0, -1),
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#2a2a2e] bg-[#18181b] text-[11px] text-[#cfc9bf] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" aria-hidden="true" />
                    Undo
                  </button>
                  <button
                    type="button"
                    disabled={config.signStrokes.length === 0}
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, signStrokes: [] }))
                    }
                    className="px-2 py-1 rounded border border-[#2a2a2e] bg-[#18181b] text-[11px] text-[#cfc9bf] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <canvas
                ref={signDrawCanvasRef}
                width={460}
                height={230}
                onPointerDown={handleSignDrawDown}
                onPointerMove={handleSignDrawMove}
                onPointerUp={handleSignDrawUp}
                onPointerCancel={handleSignDrawUp}
                aria-label="Free-draw sign lettering pad. Draw custom lettering with pen, mouse, or touch."
                className="w-full h-auto rounded border border-[#2a2a2e] cursor-crosshair touch-none"
              />

              <div className="grid grid-cols-2 gap-3 items-center">
                <label className="text-[11px] text-[#a8a29a] flex items-center justify-between gap-2">
                  <span>Draw color</span>
                  <input
                    type="color"
                    value={config.signDrawColor}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        signDrawColor: e.target.value,
                      }))
                    }
                    className="w-10 h-7 rounded bg-transparent border border-[#2a2a2e] cursor-pointer"
                  />
                </label>
                <label className="text-[11px] text-[#a8a29a] flex flex-col gap-1">
                  Line width ({config.signDrawWidth}px)
                  <input
                    type="range"
                    min={1}
                    max={14}
                    value={config.signDrawWidth}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        signDrawWidth: +e.target.value,
                      }))
                    }
                    className="w-full accent-[#c9883d]"
                  />
                </label>
              </div>

              {config.signStrokes.length > 0 &&
                config.signLetteringMode !== 'hand-drawn' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#e8a317]/40 bg-[#1a1409] px-2.5 py-1.5 text-[11px] text-[#e8c97a]">
                    <span>
                      You have {config.signStrokes.length} hand-drawn path(s).
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          signLetteringMode: 'hand-drawn',
                          showSign:
                            prev.piece !== 'sign-frame' ? true : prev.showSign,
                        }))
                      }
                      className="font-semibold underline cursor-pointer bg-transparent border-0 text-[#e8a317] p-0"
                    >
                      Switch to hand-drawn lettering
                    </button>
                  </div>
                )}

              {/* Upload a Design Picture on Sign */}
              <div className="pt-2 border-t border-[#2a2a2e] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#e8a317]">
                    Sign artwork / crest upload
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#1c1a16] border border-[#c9883d]/40 text-[#e8c97a]">
                    All file types accepted
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={signPictureInputRef}
                    type="file"
                    onChange={handleSignPictureUpload}
                    className="hidden"
                    id="sign-design-picture-upload"
                  />
                  <button
                    type="button"
                    disabled={uploadingSignPic}
                    onClick={() => signPictureInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1c1a16] border border-[#c9883d]/70 text-xs font-semibold text-[#e8a317] hover:border-[#e8a317] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingSignPic
                      ? 'Loading…'
                      : 'Upload a design picture'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortfolioModalTarget('sign-picture')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0d1829] border border-[#38bdf8]/50 text-xs font-semibold text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Choose from my portfolio
                  </button>
                  {config.signPicture && (
                    <button
                      type="button"
                      onClick={clearSignPicture}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#2a2a2e] bg-[#18181b] text-xs text-[#cfc9bf] hover:text-[#e8a317] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>

                {config.signPicture && (
                  <div className="space-y-2 bg-[#141416] border border-[#2a2a2e] rounded p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#f2efe8] font-semibold truncate max-w-[200px]">
                        {config.signPicture.fileName}
                      </span>
                      {config.signPicture.needsConversion && (
                        <span className="text-[11px] text-[#e8c97a]">
                          stored as a reference — needs conversion to use in the
                          model
                        </span>
                      )}
                      {config.signPicture.downloadUrl && (
                        <a
                          href={config.signPicture.downloadUrl}
                          download={config.signPicture.fileName}
                          className="text-[11px] text-[#e8a317] underline"
                        >
                          Download
                        </a>
                      )}
                    </div>

                    {!config.signPicture.needsConversion && (
                      <div className="grid grid-cols-3 gap-2">
                        <label className="text-[11px] text-[#a8a29a] flex flex-col gap-0.5">
                          Move X ({Math.round(config.signPicture.x * 100)}%)
                          <input
                            type="range"
                            min={0.1}
                            max={0.9}
                            step={0.02}
                            value={config.signPicture.x}
                            onChange={(e) =>
                              setConfig((prev) =>
                                prev.signPicture
                                  ? {
                                      ...prev,
                                      signPicture: {
                                        ...prev.signPicture,
                                        x: +e.target.value,
                                      },
                                    }
                                  : prev,
                              )
                            }
                            className="w-full accent-[#c9883d]"
                          />
                        </label>
                        <label className="text-[11px] text-[#a8a29a] flex flex-col gap-0.5">
                          Move Y ({Math.round(config.signPicture.y * 100)}%)
                          <input
                            type="range"
                            min={0.1}
                            max={0.9}
                            step={0.02}
                            value={config.signPicture.y}
                            onChange={(e) =>
                              setConfig((prev) =>
                                prev.signPicture
                                  ? {
                                      ...prev,
                                      signPicture: {
                                        ...prev.signPicture,
                                        y: +e.target.value,
                                      },
                                    }
                                  : prev,
                              )
                            }
                            className="w-full accent-[#c9883d]"
                          />
                        </label>
                        <label className="text-[11px] text-[#a8a29a] flex flex-col gap-0.5">
                          Size ({Math.round(config.signPicture.scale * 100)}%)
                          <input
                            type="range"
                            min={0.15}
                            max={1.1}
                            step={0.03}
                            value={config.signPicture.scale}
                            onChange={(e) =>
                              setConfig((prev) =>
                                prev.signPicture
                                  ? {
                                      ...prev,
                                      signPicture: {
                                        ...prev.signPicture,
                                        scale: +e.target.value,
                                      },
                                    }
                                  : prev,
                              )
                            }
                            className="w-full accent-[#c9883d]"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Technical Drawings Tab */}
      {!menusHidden && studioTab === 'drawings' && (
        <TechnicalDrawings
          activeTab={studioDrawingTab}
          onChangeTab={setStudioDrawingTab}
          onStartQuote={handleDrawingsStartQuote}
          plasmaPlateProps={{
            plateWidthIn: plasmaPlateWIn,
            plateHeightIn: plasmaPlateHIn,
            plateThicknessIn: plasmaPlateThicknessIn,
            plasmaAnalysis: plasmaAnalysis,
            onDownloadDxf: handleDownloadDxf,
          }}
          config={config}
        />
      )}

      {/* PANE 2: Photo Deskew & Scale Calibrate Workspace */}
      {isDeskewView && (
        <PhotoDeskewWorkspace
          uploadedPhoto={uploadedPhoto}
          onUploadFile={handlePhotoFileSelected}
          onOpenPortfolioPicker={() => setPortfolioModalTarget('deskew')}
          onUpdatePhoto={setUploadedPhoto}
          onApplyOpeningToStudio={(wFt, hFt) => {
            setConfig((prev) => ({
              ...prev,
              hasPiece: true,
              width: Math.max(1, wFt),
              height: Math.max(1, hFt),
            }));
            setDrawingDescTrust('FROM PHOTO');
            setStudioTab('3d');
          }}
          onStatusMessage={(text, kind) => setStatus({ text, kind })}
        />
      )}

      {/* PANE 3: Printable Technical Drawings, Multi-Model Drafting & Submittal Spec Sheet */}
      {isSubmittalView && (
        <SubmittalDrawingSheet
          config={config}
          jobName={sheetJobName}
          drawingNo={sheetDrawingNo}
          revision={sheetRevision}
          onJobNameChange={setSheetJobName}
          onDrawingNoChange={setSheetDrawingNo}
          onRevisionChange={setSheetRevision}
          artMode={artPortalMode}
          artThinWarning={artPortalThinWarn}
          onDownloadDxf={handleDownloadDxf}
          onDownloadPdfCutSheet={handleDownloadPdf}
          extraModels={sheetExtraModels}
          onAddExtraModel={(model) =>
            setSheetExtraModels((prev) => [...prev, model])
          }
          onRemoveExtraModel={(id) =>
            setSheetExtraModels((prev) => prev.filter((m) => m.id !== id))
          }
          activeDrawTool={activeDrawTool}
          onSelectDrawTool={setActiveDrawTool}
          plasmaPlateSummary={
            plasmaCutEnabled && plasmaAnalysis
              ? {
                  enabled: true,
                  widthIn: plasmaAnalysis.plateWidthIn,
                  heightIn: plasmaAnalysis.plateHeightIn,
                  thicknessIn: plasmaAnalysis.plateThicknessIn,
                  label: plasmaAnalysis.label,
                  islandCount: plasmaAnalysis.islandCount,
                }
              : null
          }
        />
      )}

      {/* PANE 4: Drawing Description Page (Live Front Elevation + Section + Detail Bubbles A/B/C + Spec Block + Trust & Revisions) */}
      {isDrawingDescriptionView && (
        <DrawingDescriptionSheet
          config={config}
          jobName={sheetJobName}
          drawingNo={sheetDrawingNo}
          revision={sheetRevision}
          onJobNameChange={setSheetJobName}
          onDrawingNoChange={setSheetDrawingNo}
          onRevisionChange={setSheetRevision}
          initialDimensionTrust={drawingDescTrust}
          onStatusMessage={(text, kind) => setStatus({ text, kind })}
        />
      )}

      {/* PANE 5: Tooling Lessons, Shooting Guide & Studio Support */}
      {isToolingView && (
        <ToolingView
          initialFocus={supportFocusMode}
          onChangeFocus={setSupportFocusMode}
          onBackToPortal={() => setStudioTab('3d')}
          onGoToDeskew={() => setStudioTab('deskew')}
        />
      )}

      {/* Main 2-Column Studio Workbench (always mounted so Three.js scene & camera stay alive; expands to full width when menusHidden) */}
      <div
        className={`no-print grid gap-6 pt-5 items-start ${
          menusHidden && is3DViewportActive
            ? 'grid-cols-1'
            : 'grid-cols-1 lg:grid-cols-[1.35fr_1fr]'
        } ${
          isDeskewView ||
          isSubmittalView ||
          isDrawingDescriptionView ||
          isToolingView
            ? 'hidden'
            : ''
        }`}
      >
        {/* Left: Viewport + Mode Bar / Drawing / Accents + Export Choices */}
        <div className="flex flex-col gap-3">
          {/* Upload a Photo to 3D Relief Control Bar */}
          {!menusHidden &&
            (studioTab === '3d' ||
              ((is3DViewportActive || is2DView || isIsoView) &&
                uploadedPhoto)) && (
            <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
              <input
                ref={photo3dInputRef}
                type="file"
                onChange={handlePhotoInputChange}
                aria-label="Upload a photo to build a 3D relief model"
                className="sr-only"
              />

              {!uploadedPhoto ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#f2efe8] m-0">
                      Preview your own photo in 3D Relief, Photo Deskew, 2D &amp; Isometric
                    </p>
                    <p className="text-[11px] text-[#a8a29a] m-0">
                      Stays in your browser — or drag &amp; drop a photo onto the 3D view below.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => photo3dInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Upload a photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPortfolioModalTarget('relief')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#38bdf8]/50 bg-[#0d1829] hover:border-[#38bdf8] text-[#7dd3fc] font-semibold text-xs cursor-pointer whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Choose from my portfolio
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-display uppercase tracking-[0.08em] text-xs font-bold text-[#e8a317] m-0">
                        {is2DView
                          ? 'Uploaded photo — 2D elevation'
                          : isIsoView
                            ? 'Uploaded photo — Isometric view'
                            : 'Uploaded photo — 3D interpretation'}
                        :{' '}
                        <span className="text-[#f2efe8] font-sans normal-case font-semibold break-all">
                          {uploadedPhoto.fileName}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#d5cfc5] m-0">
                        3D interpretation of your photo — not a true scan; the back side is not captured.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setStudioTab('deskew')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38bdf8]/60 bg-[#0d1829] hover:border-[#38bdf8] text-[#7dd3fc] font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                        Deskew &amp; Calibrate
                      </button>
                      <button
                        type="button"
                        onClick={() => setPortfolioModalTarget('relief')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#38bdf8]/50 bg-[#0d1829] hover:border-[#38bdf8] text-[#7dd3fc] font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        Portfolio
                      </button>
                      <button
                        type="button"
                        onClick={() => photo3dInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#c9883d]/70 bg-[#1c1a16] hover:border-[#e8a317] text-[#e8a317] font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        Upload different
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveUploadedPhoto}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4a2b2b] bg-[#1c1212] hover:border-[#f87171] text-[#fca5a5] font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        Remove photo
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#2a2a2e]">
                    <label className="flex-1 min-w-[200px] flex items-center gap-3 text-xs text-[#e2ded5]">
                      <span className="font-semibold whitespace-nowrap">
                        Relief depth
                      </span>
                      <input
                        type="range"
                        aria-label="Relief depth"
                        min={0}
                        max={2}
                        step={0.05}
                        value={uploadedPhoto.reliefDepth}
                        onChange={(e) => {
                          const depth = +e.target.value;
                          setUploadedPhoto((prev) =>
                            prev ? { ...prev, reliefDepth: depth } : prev,
                          );
                        }}
                        className="flex-1 accent-[#c9883d] cursor-pointer"
                      />
                      <span className="tabular-nums text-[11px] text-[#e8a317] font-semibold w-10 text-right">
                        {uploadedPhoto.reliefDepth.toFixed(2)}
                      </span>
                    </label>
                    <span className="text-[11px] text-[#a8a29a]">
                      Synced live across 3D View, 2D Blueprint &amp; Isometric View.
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 1: Compact Photo Perspective Deskew BEFORE Two-Point Scale Calibration */}
          {is2DView && uploadedPhoto && (
            <PhotoDeskewWorkspace
              compact
              uploadedPhoto={uploadedPhoto}
              onUploadFile={handlePhotoFileSelected}
              onOpenPortfolioPicker={() => setPortfolioModalTarget('deskew')}
              onUpdatePhoto={setUploadedPhoto}
              onStatusMessage={(text, kind) => setStatus({ text, kind })}
            />
          )}

          {/* Dedicated 2D Photo Dimensioning & Scale Calibration Toolbar (2D Blueprint tab when photo is active) */}
          {is2DView && uploadedPhoto && (
            <div className="bg-[#141416] border border-[#c9883d]/50 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Photo 2D dimension and scale tools"
                >
                  <button
                    type="button"
                    aria-pressed={photo2DMode === 'add' && interactionMode !== 'draw'}
                    onClick={() => {
                      if (interactionMode === 'draw') setInteractionMode('select');
                      setPendingCalStart(null);
                      setDraftCalSpan(null);
                      setPhoto2DMode('add');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
                      photo2DMode === 'add' && interactionMode !== 'draw'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    Add dimension
                  </button>

                  <button
                    type="button"
                    aria-pressed={photo2DMode === 'adjust' && interactionMode !== 'draw'}
                    onClick={() => {
                      if (interactionMode === 'draw') setInteractionMode('select');
                      setPendingDimStart(null);
                      setPendingCalStart(null);
                      setPhoto2DMode('adjust');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
                      photo2DMode === 'adjust' && interactionMode !== 'draw'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <Move className="w-3.5 h-3.5" aria-hidden="true" />
                    Pan / Adjust handles
                  </button>

                  <button
                    type="button"
                    aria-pressed={photo2DMode === 'calibrate' && interactionMode !== 'draw'}
                    onClick={() => {
                      if (interactionMode === 'draw') setInteractionMode('select');
                      setPendingDimStart(null);
                      setPendingCalStart(null);
                      setDraftCalSpan(null);
                      setPhoto2DMode('calibrate');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer ${
                      photo2DMode === 'calibrate' && interactionMode !== 'draw'
                        ? 'bg-[#38bdf8] text-[#0b1526] border-[#38bdf8]'
                        : 'bg-[#101012] text-[#7dd3fc] border-[#38bdf8]/45 hover:border-[#38bdf8]'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadedPhoto.calibration ? 'Re-calibrate scale' : 'Set scale'}
                  </button>

                  {(uploadedPhoto.dimensions || []).length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllPhotoDimensions}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border border-[#4a2b2b] bg-[#1c1212] text-[#fca5a5] hover:border-[#f87171] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete all ({uploadedPhoto.dimensions?.length || 0})
                    </button>
                  )}

                  {uploadedPhoto.calibration && (
                    <button
                      type="button"
                      onClick={handleClearPhotoCalibration}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs border border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:text-[#f87171] cursor-pointer"
                    >
                      Clear scale
                    </button>
                  )}
                </div>

                <span className="text-[11px] font-medium text-[#7dd3fc]">
                  {uploadedPhoto.calibration && photoReliefEntry
                    ? getCalibrationSummaryText(
                        uploadedPhoto.calibration,
                        photoReliefEntry.aspect,
                      )
                    : 'Uncalibrated (% of photo width)'}
                </span>
              </div>

              {/* Scale Calibration Known-Length Prompt after tapping 2 points */}
              {draftCalSpan && (
                <div className="bg-[#0d1f3a] border border-[#38bdf8]/60 rounded-lg p-2.5 flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-0.5 text-[11px] text-[#bae6fd]">
                    <span>Known length between the 2 points</span>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      value={calLengthInput}
                      onChange={(e) => setCalLengthInput(e.target.value)}
                      className="w-24 px-2 py-1 rounded bg-[#0a1426] border border-[#38bdf8]/50 text-white text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[11px] text-[#bae6fd]">
                    <span>Unit</span>
                    <select
                      value={calUnitInput}
                      onChange={(e) =>
                        setCalUnitInput(e.target.value as 'in' | 'ft')
                      }
                      className="px-2 py-1 rounded bg-[#0a1426] border border-[#38bdf8]/50 text-white text-xs"
                    >
                      <option value="in">inches (in)</option>
                      <option value="ft">feet (ft)</option>
                    </select>
                  </label>
                  <label className="flex-1 min-w-[140px] flex flex-col gap-0.5 text-[11px] text-[#bae6fd]">
                    <span>Feature label (optional)</span>
                    <input
                      type="text"
                      placeholder="e.g. gate width, post height"
                      value={calFeatureInput}
                      onChange={(e) => setCalFeatureInput(e.target.value)}
                      className="px-2 py-1 rounded bg-[#0a1426] border border-[#38bdf8]/50 text-white text-xs"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleApplyPhotoScaleCalibration}
                    className="px-3 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#091526] font-bold text-xs cursor-pointer"
                  >
                    Apply scale
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCalSpan(null);
                      setPendingCalStart(null);
                      setPhoto2DMode('add');
                    }}
                    className="px-2.5 py-1.5 rounded border border-[#2a2a2e] bg-[#141416] text-[#cfc9bf] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <p className="text-[11px] text-[#a8a29a] m-0">
                {photo2DMode === 'calibrate'
                  ? pendingCalStart
                    ? 'Calibration step 2: tap the second point on the known-length feature.'
                    : 'Scale calibration: tap two points on a feature whose real length you know.'
                  : pendingDimStart
                    ? 'Tap the second point on the photo to complete this dimension.'
                    : 'Tap two points on the photo to place a dimension. Drag round handles to adjust endpoints, drag the center handle to move the whole line, or tap × to delete. Pinch-zoom and scroll work outside the handles.'}
              </p>

              {/* Compact Dimension Chips for quick inspection / touch delete */}
              {(uploadedPhoto.dimensions || []).length > 0 && photoReliefEntry && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#2a2a2e]">
                  {(uploadedPhoto.dimensions || []).map((d, idx) => (
                    <span
                      key={d.id}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] border ${
                        selectedPhotoDimId === d.id
                          ? 'bg-[#2a2010] border-[#e8a317] text-[#fef3c7]'
                          : 'bg-[#101012] border-[#2a2a2e] text-[#e2ded5]'
                      }`}
                    >
                      <strong className="text-[#e8a317]">#{idx + 1}</strong>
                      <span className="tabular-nums">
                        {formatPhotoDimensionLabel(
                          d,
                          photoReliefEntry.aspect,
                          uploadedPhoto.calibration,
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeletePhotoDimension(d.id)}
                        aria-label={`Delete dimension #${idx + 1}`}
                        className="text-[#fca5a5] hover:text-white cursor-pointer bg-transparent border-0 p-0 leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Interactive Mode Switch + Drawing / Tap-to-Place Accents Bar (shown for 3D and normal 2D blueprint) */}
          {(is3DViewportActive || (is2DView && !uploadedPhoto)) && (
            <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex flex-wrap gap-1"
                  role="group"
                  aria-label="Viewport interaction mode"
                >
                  {is3DViewportActive && (
                    <button
                      type="button"
                      aria-pressed={interactionMode === 'rotate'}
                      onClick={() => setInteractionMode('rotate')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                        interactionMode === 'rotate'
                          ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                          : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Rotate
                    </button>
                  )}
                  <button
                    type="button"
                    aria-pressed={
                      interactionMode === 'select' ||
                      (is2DView && interactionMode === 'rotate')
                    }
                    onClick={() => setInteractionMode('select')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                      interactionMode === 'select' ||
                      (is2DView && interactionMode === 'rotate')
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <MousePointer2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Select
                  </button>
                  <button
                    type="button"
                    aria-pressed={interactionMode === 'draw'}
                    onClick={() => setInteractionMode('draw')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                      interactionMode === 'draw'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Draw
                  </button>
                  <button
                    type="button"
                    aria-pressed={interactionMode === 'accent'}
                    onClick={() => setInteractionMode('accent')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                      interactionMode === 'accent'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Place Accents
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStudioIsoModalTarget('piece');
                      setShowStudioIsoModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold border border-[#38bdf8]/50 bg-[#0d1829] text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer"
                    title="Open Isometric Technical Drawing View / Export PDF & PNG"
                  >
                    <Box className="w-3.5 h-3.5" aria-hidden="true" />
                    Isometric View / Print
                  </button>
                </div>

                <span className="text-[11px] text-[#a8a29a]">
                  {interactionMode === 'draw'
                    ? is2DView
                      ? 'Drawing on 2D Blueprint'
                      : 'Drawing over 3D View (rotation paused)'
                    : interactionMode === 'accent'
                      ? 'Tap a picket, then tap an accent button'
                      : is2DView
                        ? '2D Blueprint inspection'
                        : config.frozenView
                          ? '3D View Frozen'
                          : 'Drag to rotate · Tap part to color'}
                </span>
              </div>

              {/* Free Drawing Toolbar (works on BOTH 2D & 3D) */}
              {interactionMode === 'draw' && (
                <div className="pt-2 border-t border-[#2a2a2e]">
                  <FreehandDrawMenu
                    mode="blueprint"
                    activeTool={blueprintDrawTool}
                    onChangeTool={setBlueprintDrawTool}
                    canUndo={
                      is2DView
                        ? config.freeDrawStrokes2D.length > 0
                        : config.freeDrawStrokes3D.length > 0
                    }
                    canRedo={is2DView && blueprintDrawRedoStack.length > 0}
                    onUndo={() => {
                      if (is2DView) {
                        if (config.freeDrawStrokes2D.length === 0) return;
                        const last =
                          config.freeDrawStrokes2D[
                            config.freeDrawStrokes2D.length - 1
                          ];
                        setBlueprintDrawRedoStack((prev) => [...prev, [last]]);
                        setConfig((prev) => ({
                          ...prev,
                          freeDrawStrokes2D: prev.freeDrawStrokes2D.slice(0, -1),
                        }));
                      } else {
                        setConfig((prev) => ({
                          ...prev,
                          freeDrawStrokes3D: prev.freeDrawStrokes3D.slice(0, -1),
                        }));
                      }
                    }}
                    onRedo={() => {
                      if (is2DView && blueprintDrawRedoStack.length > 0) {
                        const toRestore =
                          blueprintDrawRedoStack[
                            blueprintDrawRedoStack.length - 1
                          ];
                        setBlueprintDrawRedoStack((prev) => prev.slice(0, -1));
                        setConfig((prev) => ({
                          ...prev,
                          freeDrawStrokes2D: [
                            ...prev.freeDrawStrokes2D,
                            ...toRestore,
                          ],
                        }));
                      }
                    }}
                    onClear={() => {
                      if (is2DView) {
                        if (config.freeDrawStrokes2D.length > 0) {
                          setBlueprintDrawRedoStack((prev) => [
                            ...prev,
                            config.freeDrawStrokes2D,
                          ]);
                          setConfig((prev) => ({
                            ...prev,
                            freeDrawStrokes2D: [],
                          }));
                        }
                      } else {
                        setConfig((prev) => ({
                          ...prev,
                          freeDrawStrokes3D: [],
                        }));
                      }
                    }}
                    activeColor={config.freeDrawColor}
                    onChangeColor={(color) =>
                      setConfig((prev) => ({ ...prev, freeDrawColor: color }))
                    }
                    strokeWidthPx={config.freeDrawWidth}
                    onChangeStrokeWidthPx={(w) =>
                      setConfig((prev) => ({ ...prev, freeDrawWidth: w }))
                    }
                    strokeCount={
                      is2DView
                        ? config.freeDrawStrokes2D.length
                        : config.freeDrawStrokes3D.length
                    }
                  />
                </div>
              )}

              {/* Tap-to-Place Picket Accent Toolbar */}
              {interactionMode === 'accent' && (
                <div className="space-y-2 pt-2 border-t border-[#2a2a2e]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#e8a317]">
                      {config.selectedPicketIndex !== null
                        ? `Picket #${config.selectedPicketIndex + 1} selected`
                        : supportsPickets
                          ? 'Tap any picket to select it'
                          : 'Pickets require Gate or Railing'}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'knuckle', label: 'Knuckle' },
                          { id: 'emblem', label: 'Emblem' },
                          { id: 'leaf', label: 'Leaf' },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAttachAccentToSelected(item.id)}
                          className={`px-3 py-1 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                            activeAccentTool === item.id
                              ? 'border-[#e8a317] bg-[#c9883d] text-[#141210]'
                              : 'border-[#c9883d]/60 bg-[#1c1a16] text-[#e8a317] hover:border-[#e8a317]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}

                      {config.selectedPicketIndex !== null &&
                        (config.picketAccents[config.selectedPicketIndex] || [])
                          .length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAccentFromSelected()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#2a2a2e] bg-[#18181b] text-xs text-[#cfc9bf] hover:border-[#e8a317] hover:text-[#e8a317] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            Remove Accent
                          </button>
                        )}
                    </div>

                    <span className="text-[11px] text-[#cfc9bf] ml-auto tabular-nums">
                      Knuckles: {picketStats.accentCounts.knuckle} · Emblems:{' '}
                      {picketStats.accentCounts.emblem} · Leaves:{' '}
                      {picketStats.accentCounts.leaf}
                    </span>
                  </div>

                  {config.selectedPicketIndex !== null &&
                    (config.picketAccents[config.selectedPicketIndex] || [])
                      .length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-[#a8a29a]">
                          On Picket #{config.selectedPicketIndex + 1}:
                        </span>
                        {(
                          config.picketAccents[config.selectedPicketIndex] || []
                        ).map((acc, idx) => (
                          <button
                            key={`${acc}-${idx}`}
                            type="button"
                            onClick={() => handleRemoveAccentFromSelected(idx)}
                            title="Click to remove this accent"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#cfc9bf] hover:border-[#e8a317] cursor-pointer"
                          >
                            {acc} ×
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {/* Active Measure Tool Panel (Inches first, Millimeters alongside) */}
          {!menusHidden && activeMeasureTool && (
            <div className="bg-[#101622] border border-[#38bdf8]/50 rounded-lg p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-[#7dd3fc]" aria-hidden="true" />
                  <h4 className="font-display uppercase tracking-[0.08em] text-xs text-[#7dd3fc] m-0">
                    Measure Tool —{' '}
                    {activeMeasureTool === 'tape'
                      ? 'Tape Measure'
                      : activeMeasureTool === 'calipers'
                        ? 'Digital Calipers'
                        : activeMeasureTool === 'angle'
                          ? 'Angle Finder'
                          : 'Level & Plumb'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMeasureTool(null)}
                  className="text-[11px] text-[#a8a29a] hover:text-white bg-transparent border-0 cursor-pointer"
                >
                  Close
                </button>
              </div>

              {activeMeasureTool === 'tape' && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setInteractionMode((cur) => (cur === 'measure' ? 'rotate' : 'measure'))
                      }
                      className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                        interactionMode === 'measure'
                          ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8]'
                          : 'bg-[#18181b] text-[#7dd3fc] border-[#38bdf8]/40'
                      }`}
                    >
                      {interactionMode === 'measure'
                        ? 'Tap 2 points on 3D model (Active)'
                        : 'Activate 3D Tap-to-Measure'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sceneRef.current?.clearMeasurePoints();
                        setMeasureInfo(null);
                      }}
                      className="px-2 py-1 rounded border border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] cursor-pointer"
                    >
                      Clear points
                    </button>
                    <span className="text-[#e2ded5] tabular-nums ml-auto">
                      Piece Span:{' '}
                      <strong>
                        {(config.width * 12).toFixed(2)}&quot; ({(config.width * 304.8).toFixed(1)} mm)
                      </strong>{' '}
                      ×{' '}
                      <strong>
                        {(config.height * 12).toFixed(2)}&quot; ({(config.height * 304.8).toFixed(1)} mm)
                      </strong>
                    </span>
                  </div>
                  <p className="m-0 text-[#bae6fd] tabular-nums">
                    {measureInfo
                      ? measureInfo.hasStartOnly
                        ? 'Start point placed on 3D piece — tap a second point to read distance.'
                        : `Measured Span: ${measureInfo.inches.toFixed(2)}" (${measureInfo.mm.toFixed(1)} mm) · ${measureInfo.feet.toFixed(2)} ft`
                      : 'Click two points on the 3D ironwork or Plasma Cut steel plate to read exact span (inches first, mm alongside).'}
                  </p>
                </div>
              )}

              {activeMeasureTool === 'calipers' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                    <label className="flex flex-col gap-1 text-[#cfc9bf]">
                      <span>
                        Caliper Check Reading: <strong className="text-white">{caliperSampleIn.toFixed(3)}&quot;</strong>{' '}
                        ({(caliperSampleIn * 25.4).toFixed(2)} mm)
                      </span>
                      <input
                        type="range"
                        min={0.06}
                        max={2.0}
                        step={0.005}
                        value={caliperSampleIn}
                        onChange={(e) => setCaliperSampleIn(+e.target.value)}
                        className="accent-[#38bdf8]"
                      />
                    </label>
                    <div className="rounded bg-[#0b0f19] border border-[#2a2a2e] p-2 text-[11px] space-y-0.5 tabular-nums">
                      <div>
                        Plate setting:{' '}
                        <strong>{plasmaPlateThicknessIn.toFixed(4)}&quot;</strong> (
                        {(plasmaPlateThicknessIn * 25.4).toFixed(2)} mm)
                      </div>
                      <div className="text-[#fca5a5]">
                        Physical caliper calibration status: NEEDING RAY&apos;S MEASUREMENT
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeMeasureTool === 'angle' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <label className="flex flex-col gap-1 text-[#cfc9bf]">
                    <span>
                      Protractor / Miter Angle: <strong className="text-white">{angleFinderDeg.toFixed(1)}°</strong>{' '}
                      (Complementary: {(90 - angleFinderDeg).toFixed(1)}°)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      step={0.5}
                      value={angleFinderDeg}
                      onChange={(e) => setAngleFinderDeg(+e.target.value)}
                      className="accent-[#38bdf8]"
                    />
                  </label>
                  <div className="rounded bg-[#0b0f19] border border-[#2a2a2e] p-2 text-[11px] tabular-nums">
                    Slope Rise over 12&quot; run (304.8 mm):{' '}
                    <strong>{(Math.tan((angleFinderDeg * Math.PI) / 180) * 12).toFixed(2)}&quot;</strong> (
                    {(Math.tan((angleFinderDeg * Math.PI) / 180) * 304.8).toFixed(1)} mm)
                  </div>
                </div>
              )}

              {activeMeasureTool === 'level' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <label className="flex flex-col gap-1 text-[#cfc9bf]">
                    <span>
                      Stage / Horizon Tilt Check: <strong className="text-white">{horizonTiltDeg.toFixed(1)}°</strong>
                    </span>
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.2}
                      value={horizonTiltDeg}
                      onChange={(e) => setHorizonTiltDeg(+e.target.value)}
                      className="accent-[#38bdf8]"
                    />
                  </label>
                  <div className="rounded bg-[#0b0f19] border border-[#2a2a2e] p-2 text-[11px] tabular-nums">
                    <div>
                      Drop over {(config.width * 12).toFixed(1)}&quot; ({(config.width * 304.8).toFixed(0)} mm) span:{' '}
                      <strong>
                        {(Math.tan((Math.abs(horizonTiltDeg) * Math.PI) / 180) * config.width * 12).toFixed(2)}&quot;
                      </strong>{' '}
                      (
                      {(Math.tan((Math.abs(horizonTiltDeg) * Math.PI) / 180) * config.width * 304.8).toFixed(1)} mm)
                    </div>
                    <div className="text-[#fca5a5]">Jobsite driveway grade: NEEDING RAY&apos;S MEASUREMENT</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Fabricate Tool Panel (Plasma Cut 3D Extruded Plate / Weld / Grind / Drill) */}
          {!menusHidden && activeFabricateTool && (
            <div className="bg-[#141418] border border-[#c9883d]/70 rounded-lg p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[#e8a317]" aria-hidden="true" />
                  <h4 className="font-display uppercase tracking-[0.08em] text-xs text-[#e8a317] m-0">
                    {activeFabricateTool === 'plasma-cut'
                      ? 'Plasma Cut — 3D Extruded Steel Plate'
                      : activeFabricateTool === 'weld'
                        ? 'Weld Setup & Code Reference'
                        : activeFabricateTool === 'grind'
                          ? 'Grind & Surface Prep'
                          : 'Drill & Hole Prep'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveFabricateTool(null)}
                  className="text-[11px] text-[#a8a29a] hover:text-white bg-transparent border-0 cursor-pointer"
                >
                  Close panel
                </button>
              </div>

              {activeFabricateTool === 'plasma-cut' && (
                <div className="space-y-3">
                  <input
                    ref={plasmaUploadInputRef}
                    type="file"
                    onChange={handlePlasmaPlateImageUpload}
                    className="hidden"
                  />

                  {/* Honest Status & Enable Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#9a3412]/70 bg-[#2a120b] px-3 py-2">
                    <span className="text-[11px] font-bold text-[#fed7aa]">
                      CONCEPT CUTOUT — NOT SHOP-READY (Kerf &amp; safe bridge width NEEDING RAY&apos;S MEASUREMENT)
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#f2efe8] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={plasmaCutEnabled}
                          onChange={(e) => setPlasmaCutEnabled(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#e8a317]"
                        />
                        Show 3D Steel Plate
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setPlasmaCutEnabled(false);
                          setActiveFabricateTool(null);
                        }}
                        className="text-[11px] text-[#fca5a5] underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Remove plate
                      </button>
                    </div>
                  </div>

                  {/* Input Source Tabs: 1. TYPE, 2. FREEHAND DRAW, 3. UPLOAD */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPlasmaInputSource('type');
                        setPlasmaCutEnabled(true);
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold text-left transition-colors cursor-pointer flex items-center justify-between ${
                        plasmaInputSource === 'type'
                          ? 'border-[#e8a317] bg-[#1f1b13] text-[#f59e0b]'
                          : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#3a3a40]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Type className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        1. TYPE (Word / Name)
                      </span>
                      {plasmaInputSource === 'type' && (
                        <span className="w-2 h-2 rounded-full bg-[#e8a317] shrink-0" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlasmaInputSource('draw');
                        setPlasmaCutEnabled(true);
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold text-left transition-colors cursor-pointer flex items-center justify-between ${
                        plasmaInputSource === 'draw'
                          ? 'border-[#f59e0b] bg-[#22170b] text-[#fbbf24]'
                          : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#3a3a40]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        2. FREEHAND DRAW
                      </span>
                      {plasmaInputSource === 'draw' && (
                        <span className="w-2 h-2 rounded-full bg-[#f59e0b] shrink-0" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlasmaInputSource('upload');
                        setPlasmaCutEnabled(true);
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold text-left transition-colors cursor-pointer flex items-center justify-between ${
                        plasmaInputSource === 'upload'
                          ? 'border-[#38bdf8] bg-[#0f1724] text-[#7dd3fc]'
                          : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#3a3a40]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        3. UPLOAD (Silhouette)
                      </span>
                      {plasmaInputSource === 'upload' && (
                        <span className="w-2 h-2 rounded-full bg-[#38bdf8] shrink-0" />
                      )}
                    </button>
                  </div>

                  {/* Active Input Panel */}
                  {plasmaInputSource === 'type' && (
                    <div className="rounded-lg border border-[#e8a317] bg-[#1a1814] p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-display uppercase tracking-[0.08em] text-[11px] font-bold text-[#e8a317] flex items-center gap-1.5">
                          <Type className="w-3.5 h-3.5" aria-hidden="true" />
                          Type Lettering / Monogram (Word Cutout)
                        </span>
                        <span className="text-[10px] text-[#a8a29a]">
                          Browser fonts only · Real 3D steel extrusion
                        </span>
                      </div>

                      <input
                        type="text"
                        aria-label="Word or name to plasma cut"
                        value={plasmaText}
                        maxLength={24}
                        onChange={(e) => {
                          setPlasmaText(e.target.value);
                          setPlasmaInputSource('type');
                          setPlasmaCutEnabled(true);
                        }}
                        placeholder="Type word or name (e.g. RAY)"
                        className="w-full px-3 py-1.5 rounded border border-[#2a2a2e] bg-[#0b0b0e] text-white font-bold tracking-[0.06em]"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-1 text-[11px] text-[#cfc9bf]">
                          <span className="font-semibold text-[#e2ded5]">Letter Style (Fonts)</span>
                          <select
                            value={
                              plasmaLetterStyle === 'block-stencil'
                                ? 'stencil'
                                : plasmaLetterStyle === 'condensed'
                                  ? 'narrow'
                                  : plasmaLetterStyle
                            }
                            onChange={(e) => {
                              setPlasmaLetterStyle(e.target.value as PlasmaLetterStyle);
                              setPlasmaInputSource('type');
                              setPlasmaCutEnabled(true);
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#0b0b0e] border border-[#2a2a2e] text-white text-xs"
                          >
                            {PLASMA_LETTER_STYLES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#cfc9bf]">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#e2ded5]">Letter Height</span>
                            <span className="text-white font-mono">
                              {plasmaLetterHeightIn.toFixed(1)}&quot; ({(plasmaLetterHeightIn * 25.4).toFixed(0)} mm)
                            </span>
                          </div>
                          <input
                            type="range"
                            min={2.5}
                            max={Math.max(4, plasmaPlateHIn * 0.88)}
                            step={0.5}
                            value={plasmaLetterHeightIn}
                            onChange={(e) => {
                              setPlasmaLetterHeightIn(+e.target.value);
                              setPlasmaInputSource('type');
                              setPlasmaCutEnabled(true);
                            }}
                            className="accent-[#e8a317]"
                          />
                        </label>
                      </div>

                      {/* Lettering Counter / Bridge helper note */}
                      {detectEnclosedLetters(plasmaText).length > 0 &&
                        plasmaLetterStyle !== 'stencil' &&
                        plasmaLetterStyle !== 'block-stencil' && (
                          <div className="flex items-start gap-1.5 rounded border border-amber-600/60 bg-amber-950/40 px-2.5 py-1.5 text-[11px] text-amber-200">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              Letters in your text have enclosed centers (
                              <strong>{detectEnclosedLetters(plasmaText).join(', ')}</strong>
                              ). In this style, inner steel counters will fall out when cut. Switch to{' '}
                              <button
                                type="button"
                                onClick={() => {
                                  setPlasmaLetterStyle('stencil');
                                  setPlasmaInputSource('type');
                                  setPlasmaCutEnabled(true);
                                }}
                                className="underline font-bold text-white hover:text-[#fed7aa] cursor-pointer bg-transparent border-0 p-0"
                              >
                                Stencil (Plasma-Friendly)
                              </button>{' '}
                              to keep all centers connected with solid steel bridges!
                            </span>
                          </div>
                        )}
                    </div>
                  )}

                  {plasmaInputSource === 'draw' && (
                    <div className="rounded-lg border border-[#f59e0b] bg-[#1a140e] p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display uppercase tracking-[0.08em] text-[11px] font-bold text-[#fbbf24] flex items-center gap-1.5">
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Freehand Draw (Mouse &amp; Touch Cut Paths)
                        </span>
                        <span className="text-[10px] text-[#a8a29a]">
                          Strokes become 3D plasma cutout holes &amp; slots
                        </span>
                      </div>

                      {/* Full Freehand Draw Menu (Pen, Marker, Eraser, Line, Circle, Rectangle, Undo, Redo, Clear) */}
                      <FreehandDrawMenu
                        mode="plasma"
                        activeTool={plasmaDrawTool}
                        onChangeTool={(t) => setPlasmaDrawTool(t)}
                        canUndo={plasmaDrawStrokes.length > 0}
                        canRedo={plasmaDrawRedoStack.length > 0}
                        onUndo={handlePlasmaDrawUndo}
                        onRedo={handlePlasmaDrawRedo}
                        onClear={handlePlasmaDrawClear}
                        strokeWidthIn={plasmaDrawWidthIn}
                        onChangeStrokeWidthIn={(w) => setPlasmaDrawWidthIn(w)}
                        fillClosed={plasmaDrawFillClosed}
                        onChangeFillClosed={(f) => setPlasmaDrawFillClosed(f)}
                        bridgeIslands={plasmaDrawBridgeIslands}
                        onChangeBridgeIslands={(b) => setPlasmaDrawBridgeIslands(b)}
                        onCloseShape={handlePlasmaDrawCloseShape}
                        onSmooth={handlePlasmaDrawSmooth}
                        strokeCount={plasmaDrawStrokes.length}
                      />

                      {/* Interactive Draw Canvas */}
                      <div className="relative rounded-lg border border-[#3a3a40] bg-[#121316] p-2 flex flex-col items-center">
                        <canvas
                          ref={plasmaDrawCanvasRef}
                          width={520}
                          height={Math.max(
                            160,
                            Math.min(
                              300,
                              Math.round(520 * (plasmaPlateHIn / Math.max(6, plasmaPlateWIn))),
                            ),
                          )}
                          onPointerDown={handlePlasmaDrawPointerDown}
                          onPointerMove={handlePlasmaDrawPointerMove}
                          onPointerUp={handlePlasmaDrawPointerUp}
                          onPointerCancel={handlePlasmaDrawPointerUp}
                          className="w-full max-w-[520px] rounded border border-[#2a2a2e] touch-none cursor-crosshair shadow-inner"
                        />
                        <div className="flex items-center justify-between w-full max-w-[520px] text-[10px] text-[#a8a29a] mt-1.5 px-1">
                          <span>
                            {plasmaDrawStrokes.length} stroke(s) on plate · Tool:{' '}
                            <strong className="text-white">
                              {plasmaDrawTool === 'pen'
                                ? 'Plasma Torch (Pen)'
                                : plasmaDrawTool === 'marker'
                                  ? 'Broad Kerf (Marker)'
                                  : plasmaDrawTool === 'eraser'
                                    ? 'Erase / Restore Steel'
                                    : plasmaDrawTool === 'line'
                                      ? 'Straight Line'
                                      : plasmaDrawTool === 'circle'
                                        ? 'Circle'
                                        : 'Rectangle'}
                            </strong>
                          </span>
                          <span>
                            Plate size: {plasmaPlateWIn}&quot; × {plasmaPlateHIn}&quot; ({(plasmaPlateWIn * 25.4).toFixed(0)} × {(plasmaPlateHIn * 25.4).toFixed(0)} mm)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {plasmaInputSource === 'upload' && (
                    <div className="rounded-lg border border-[#38bdf8] bg-[#0f1724] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display uppercase tracking-[0.08em] text-[11px] font-bold text-[#7dd3fc] flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          Upload Silhouette / Artwork (Luminance Cut)
                        </span>
                        <span className="text-[10px] text-[#a8a29a]">
                          PNG, JPG, SVG or TXT raster
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => plasmaUploadInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#091526] font-bold text-xs cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          {plasmaUploadUrl ? 'Replace File' : 'Upload Cutout / SVG / TXT'}
                        </button>
                        {plasmaUploadLabel && (
                          <span className="text-[11px] text-[#e2ded5] truncate max-w-[160px]">
                            {plasmaUploadLabel}
                          </span>
                        )}
                      </div>
                      {plasmaUploadNotice && (
                        <p className="m-0 rounded border border-[#f59e0b]/60 bg-[#2a1808] px-2 py-1.5 text-[11px] text-[#fde68a]">
                          {plasmaUploadNotice}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-[#cfc9bf]">
                        <label className="flex flex-col gap-0.5">
                          <span>Brightness Threshold ({plasmaThresh})</span>
                          <input
                            type="range"
                            min={40}
                            max={220}
                            step={2}
                            value={plasmaThresh}
                            onChange={(e) => {
                              setPlasmaThresh(+e.target.value);
                              if (plasmaUploadUrl) setPlasmaInputSource('upload');
                            }}
                            className="accent-[#38bdf8]"
                          />
                        </label>
                        <div className="flex flex-col justify-end gap-1">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={plasmaInvert}
                              onChange={(e) => {
                                setPlasmaInvert(e.target.checked);
                                if (plasmaUploadUrl) setPlasmaInputSource('upload');
                              }}
                              className="w-3.5 h-3.5 accent-[#38bdf8]"
                            />
                            <span>Invert light/dark</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={plasmaBridgeIslands}
                              onChange={(e) => {
                                setPlasmaBridgeIslands(e.target.checked);
                                if (plasmaUploadUrl) setPlasmaInputSource('upload');
                              }}
                              className="w-3.5 h-3.5 accent-[#e8a317]"
                            />
                            <span>Stencil-bridge islands</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Plate Geometry + Readiness Check */}
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-3 items-start">
                    <div className="space-y-3">
                      {/* 1. PLATE SHAPE PICKER UI */}
                      <div className="space-y-2 p-3 rounded-lg bg-[#101014] border border-[#2a2a2e]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Box className="w-4 h-4 text-[#e8a317]" aria-hidden="true" />
                            <span className="font-display uppercase tracking-[0.08em] text-xs font-bold text-white">
                              Plate Contour Shape
                            </span>
                            <span className="text-[11px] text-[#e8a317] font-semibold">
                              ({formatShapeDimensions(plasmaPlateShapeParams)})
                            </span>
                          </div>
                          <span className="text-[10px] text-[#a8a29a]">
                            Select contour shape · Real 3D steel extrusion &amp; DXF perimeter
                          </span>
                        </div>

                        {/* Shape Buttons: Rectangle, Circle, Arch-Top, Oval, Diamond, Hexagon, Triangle, Half-Round, Custom */}
                        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-1.5">
                          {PLASMA_PLATE_SHAPES.map((shapeOpt) => {
                            const isSelected = plasmaPlateShape === shapeOpt.id;
                            return (
                              <button
                                key={shapeOpt.id}
                                type="button"
                                onClick={() => {
                                  setPlasmaPlateShape(shapeOpt.id);
                                  setPlasmaCutEnabled(true);
                                  if (shapeOpt.id === 'circle') {
                                    setPlasmaPlateHIn(plasmaPlateWIn);
                                  } else if (shapeOpt.id === 'arch-top') {
                                    if (!plasmaPlateArchHeightIn || plasmaPlateArchHeightIn === 0) {
                                      setPlasmaPlateArchHeightIn(+(plasmaPlateHIn * 0.28).toFixed(1));
                                    }
                                  }
                                }}
                                title={shapeOpt.shortDesc}
                                className={`px-2 py-2 rounded-lg border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                                  isSelected
                                    ? 'border-[#e8a317] bg-[#241a0e] text-[#f59e0b] shadow-md ring-1 ring-[#e8a317]'
                                    : 'border-[#2a2a2e] bg-[#141418] text-[#cfc9bf] hover:border-[#e8a317]/60 hover:text-white'
                                }`}
                              >
                                <svg
                                  viewBox="0 0 32 32"
                                  className={`w-6 h-6 shrink-0 ${isSelected ? 'text-[#e8a317]' : 'text-[#888]'}`}
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  {shapeOpt.id === 'rectangle' && (
                                    <rect x="3" y="6" width="26" height="20" rx="1" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                  {shapeOpt.id === 'circle' && (
                                    <circle cx="16" cy="16" r="12" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                  {shapeOpt.id === 'arch-top' && (
                                    <path
                                      d="M 4 26 L 28 26 L 28 14 C 28 6 4 6 4 14 Z"
                                      fill={isSelected ? 'currentColor' : 'none'}
                                      fillOpacity="0.18"
                                    />
                                  )}
                                  {shapeOpt.id === 'oval' && (
                                    <ellipse cx="16" cy="16" rx="13" ry="9" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                  {shapeOpt.id === 'diamond' && (
                                    <polygon points="16,3 29,16 16,29 3,16" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                  {shapeOpt.id === 'hexagon' && (
                                    <polygon
                                      points="16,3 28,10 28,22 16,29 4,22 4,10"
                                      fill={isSelected ? 'currentColor' : 'none'}
                                      fillOpacity="0.18"
                                    />
                                  )}
                                  {shapeOpt.id === 'triangle' && (
                                    <polygon points="16,4 29,27 3,27" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                  {shapeOpt.id === 'half-round' && (
                                    <path
                                      d="M 28 24 L 4 24 A 12 12 0 0 1 28 24 Z"
                                      fill={isSelected ? 'currentColor' : 'none'}
                                      fillOpacity="0.18"
                                    />
                                  )}
                                  {shapeOpt.id === 'custom' && (
                                    <rect x="4" y="6" width="24" height="20" rx="4" strokeDasharray="3 2" fill={isSelected ? 'currentColor' : 'none'} fillOpacity="0.18" />
                                  )}
                                </svg>
                                <span className="text-[11px] font-bold leading-tight truncate w-full">
                                  {shapeOpt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Sizing & Thickness Controls Grid tailored to chosen shape */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px] text-[#cfc9bf]">
                        {plasmaPlateShape === 'circle' ? (
                          /* Circle: Diameter (inches first, mm alongside) */
                          <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e] sm:col-span-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">Plate Diameter (Ø)</span>
                              <span className="text-[10px] text-[#a8a29a]">
                                {(plasmaPlateWIn * 25.4).toFixed(1)} mm
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1">
                                <SpinbuttonInput
                                  min={4}
                                  max={120}
                                  step="any"
                                  value={plasmaPlateWIn}
                                  onCommit={(val) => {
                                    const safe = Math.max(4, Math.min(120, val));
                                    setPlasmaPlateWIn(safe);
                                    setPlasmaPlateHIn(safe);
                                  }}
                                  className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                  in
                                </span>
                              </div>
                              <div className="relative w-24">
                                <SpinbuttonInput
                                  min={100}
                                  max={3048}
                                  step="any"
                                  decimals={2}
                                  value={+(plasmaPlateWIn * 25.4).toFixed(2)}
                                  onCommit={(val) => {
                                    const inVal = +(val / 25.4).toFixed(2);
                                    const safe = Math.max(4, Math.min(120, inVal));
                                    setPlasmaPlateWIn(safe);
                                    setPlasmaPlateHIn(safe);
                                  }}
                                  className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                  mm
                                </span>
                              </div>
                            </div>
                            <input
                              type="range"
                              min={6}
                              max={72}
                              step={1}
                              value={Math.min(72, Math.max(6, plasmaPlateWIn))}
                              onChange={(e) => {
                                const v = +e.target.value;
                                setPlasmaPlateWIn(v);
                                setPlasmaPlateHIn(v);
                              }}
                              className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                            />
                            <div className="text-[10px] text-[#e8a317] mt-0.5 font-mono">
                              Radius: {(plasmaPlateWIn / 2).toFixed(2)}&quot; ({((plasmaPlateWIn / 2) * 25.4).toFixed(1)} mm) · Circumference: {(plasmaPlateWIn * Math.PI).toFixed(1)}&quot;
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Width / Major Axis / Base / Points (Inches first, mm alongside) */}
                            <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-white">
                                  {plasmaPlateShape === 'arch-top'
                                    ? 'Plate Width (Base)'
                                    : plasmaPlateShape === 'oval'
                                      ? 'Major Axis (Width)'
                                      : plasmaPlateShape === 'diamond'
                                        ? 'Corner Span (Width)'
                                        : plasmaPlateShape === 'hexagon'
                                          ? 'Across Points (Width)'
                                          : plasmaPlateShape === 'triangle'
                                            ? 'Base Width'
                                            : plasmaPlateShape === 'half-round'
                                              ? 'Base Diameter'
                                              : plasmaPlateShape === 'custom'
                                                ? 'Plate Width'
                                                : 'Plate Width'}
                                </span>
                                <span className="text-[10px] text-[#a8a29a]">
                                  {(plasmaPlateWIn * 25.4).toFixed(1)} mm
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <SpinbuttonInput
                                    min={4}
                                    max={120}
                                    step="any"
                                    value={plasmaPlateWIn}
                                    onCommit={(val) => {
                                      setPlasmaPlateWIn(Math.max(4, Math.min(120, val)));
                                    }}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                    in
                                  </span>
                                </div>
                                <div className="relative w-20">
                                  <SpinbuttonInput
                                    min={100}
                                    max={3048}
                                    step="any"
                                    decimals={2}
                                    value={+(plasmaPlateWIn * 25.4).toFixed(2)}
                                    onCommit={(val) => {
                                      const inVal = +(val / 25.4).toFixed(2);
                                      setPlasmaPlateWIn(Math.max(4, Math.min(120, inVal)));
                                    }}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                    mm
                                  </span>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={6}
                                max={72}
                                step={1}
                                value={Math.min(72, Math.max(6, plasmaPlateWIn))}
                                onChange={(e) => setPlasmaPlateWIn(+e.target.value)}
                                className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                              />
                            </div>

                            {/* Height / Minor Axis / Rise / Flats (Inches first, mm alongside) */}
                            <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-white">
                                  {plasmaPlateShape === 'arch-top'
                                    ? 'Overall Height'
                                    : plasmaPlateShape === 'oval'
                                      ? 'Minor Axis (Height)'
                                      : plasmaPlateShape === 'diamond'
                                        ? 'Vertical Span (Height)'
                                        : plasmaPlateShape === 'hexagon'
                                          ? 'Across Flats (Height)'
                                          : plasmaPlateShape === 'triangle'
                                            ? 'Apex Height'
                                            : plasmaPlateShape === 'half-round'
                                              ? 'Semicircle Rise'
                                              : plasmaPlateShape === 'custom'
                                                ? 'Plate Height'
                                                : 'Plate Height'}
                                </span>
                                <span className="text-[10px] text-[#a8a29a]">
                                  {(plasmaPlateHIn * 25.4).toFixed(1)} mm
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <SpinbuttonInput
                                    min={3}
                                    max={96}
                                    step="any"
                                    value={plasmaPlateHIn}
                                    onCommit={(val) => {
                                      setPlasmaPlateHIn(Math.max(3, Math.min(96, val)));
                                    }}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                    in
                                  </span>
                                </div>
                                <div className="relative w-20">
                                  <SpinbuttonInput
                                    min={76}
                                    max={2440}
                                    step="any"
                                    decimals={2}
                                    value={+(plasmaPlateHIn * 25.4).toFixed(2)}
                                    onCommit={(val) => {
                                      const inVal = +(val / 25.4).toFixed(2);
                                      setPlasmaPlateHIn(Math.max(3, Math.min(96, inVal)));
                                    }}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                    mm
                                  </span>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={4}
                                max={48}
                                step={1}
                                value={Math.min(48, Math.max(4, plasmaPlateHIn))}
                                onChange={(e) => setPlasmaPlateHIn(+e.target.value)}
                                className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                              />
                            </div>
                          </>
                        )}

                        {/* Arch-Top Extra Dimension: Arch Rise */}
                        {plasmaPlateShape === 'arch-top' && (
                          <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">Arch Crown Rise</span>
                              <span className="text-[10px] text-[#a8a29a]">
                                {(plasmaPlateArchHeightIn * 25.4).toFixed(1)} mm
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1">
                                <SpinbuttonInput
                                  min={1}
                                  max={Math.max(2, +(plasmaPlateHIn * 0.75).toFixed(2))}
                                  step="any"
                                  value={plasmaPlateArchHeightIn}
                                  onCommit={(val) => {
                                    setPlasmaPlateArchHeightIn(Math.max(1, Math.min(plasmaPlateHIn * 0.75, val)));
                                  }}
                                  className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                  in
                                </span>
                              </div>
                              <div className="relative w-20">
                                <SpinbuttonInput
                                  min={25}
                                  max={+(Math.max(2, plasmaPlateHIn * 0.75) * 25.4 + 0.1).toFixed(2)}
                                  step="any"
                                  decimals={2}
                                  value={+(plasmaPlateArchHeightIn * 25.4).toFixed(2)}
                                  onCommit={(val) => {
                                    const inVal = +(val / 25.4).toFixed(2);
                                    setPlasmaPlateArchHeightIn(Math.max(1, Math.min(plasmaPlateHIn * 0.75, inVal)));
                                  }}
                                  className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                  mm
                                </span>
                              </div>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={Math.max(2, Math.round(plasmaPlateHIn * 0.75))}
                              step={0.5}
                              value={Math.min(plasmaPlateHIn * 0.75, Math.max(1, plasmaPlateArchHeightIn))}
                              onChange={(e) => setPlasmaPlateArchHeightIn(+e.target.value)}
                              className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                            />
                            <div className="text-[10px] text-[#a8a29a]">
                              Straight Leg: {(plasmaPlateHIn - plasmaPlateArchHeightIn).toFixed(1)}&quot;
                            </div>
                          </div>
                        )}

                        {/* Custom Shape Extra Dimensions: Corner Radius & Arch Crown Rise */}
                        {plasmaPlateShape === 'custom' && (
                          <>
                            <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-white">Corner Radius</span>
                                <span className="text-[10px] text-[#a8a29a]">
                                  {(plasmaPlateCornerRadiusIn * 25.4).toFixed(1)} mm
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <SpinbuttonInput
                                    min={0}
                                    max={Math.min(6, plasmaPlateWIn / 3, plasmaPlateHIn / 3)}
                                    step="any"
                                    value={plasmaPlateCornerRadiusIn}
                                    onCommit={(val) => setPlasmaPlateCornerRadiusIn(Math.max(0, val))}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                    in
                                  </span>
                                </div>
                                <div className="relative w-20">
                                  <SpinbuttonInput
                                    min={0}
                                    max={+(Math.min(6, plasmaPlateWIn / 3, plasmaPlateHIn / 3) * 25.4 + 0.1).toFixed(2)}
                                    step="any"
                                    decimals={2}
                                    value={+(plasmaPlateCornerRadiusIn * 25.4).toFixed(2)}
                                    onCommit={(val) => setPlasmaPlateCornerRadiusIn(Math.max(0, +(val / 25.4).toFixed(2)))}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                    mm
                                  </span>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={Math.min(6, plasmaPlateWIn / 3, plasmaPlateHIn / 3)}
                                step={0.125}
                                value={plasmaPlateCornerRadiusIn}
                                onChange={(e) => setPlasmaPlateCornerRadiusIn(+e.target.value)}
                                className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                              />
                            </div>

                            <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-white">Arch Crown Rise</span>
                                <span className="text-[10px] text-[#a8a29a]">
                                  {(plasmaPlateArchHeightIn * 25.4).toFixed(1)} mm
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <SpinbuttonInput
                                    min={0}
                                    max={+(plasmaPlateHIn * 0.75).toFixed(2)}
                                    step="any"
                                    value={plasmaPlateArchHeightIn}
                                    onCommit={(val) => setPlasmaPlateArchHeightIn(Math.max(0, val))}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#888] pointer-events-none">
                                    in
                                  </span>
                                </div>
                                <div className="relative w-20">
                                  <SpinbuttonInput
                                    min={0}
                                    max={+(plasmaPlateHIn * 0.75 * 25.4 + 0.1).toFixed(2)}
                                    step="any"
                                    decimals={2}
                                    value={+(plasmaPlateArchHeightIn * 25.4).toFixed(2)}
                                    onCommit={(val) => setPlasmaPlateArchHeightIn(Math.max(0, +(val / 25.4).toFixed(2)))}
                                    className="w-full px-2 py-1 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-xs font-mono focus:border-[#e8a317] focus:outline-none"
                                  />
                                  <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                    mm
                                  </span>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={Math.max(1, Math.round(plasmaPlateHIn * 0.75))}
                                step={0.5}
                                value={plasmaPlateArchHeightIn}
                                onChange={(e) => setPlasmaPlateArchHeightIn(+e.target.value)}
                                className="accent-[#e8a317] w-full mt-0.5 cursor-pointer"
                              />
                            </div>
                          </>
                        )}

                        {/* Plate Thickness (Presets 1/8 to 1" + Custom thickness input) */}
                        <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">Plate Thickness</span>
                            <span className="text-[10px] text-[#e8a317] font-mono">
                              {(plasmaPlateThicknessIn * 25.4).toFixed(2)} mm
                            </span>
                          </div>
                          <select
                            value={
                              PLASMA_THICKNESS_PRESETS.some(
                                (p) => Math.abs(p.value - plasmaPlateThicknessIn) < 0.001,
                              )
                                ? plasmaPlateThicknessIn
                                : 'custom'
                            }
                            onChange={(e) => {
                              if (e.target.value !== 'custom') {
                                setPlasmaPlateThicknessIn(+e.target.value);
                              }
                            }}
                            className="w-full px-2 py-1 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs font-medium cursor-pointer"
                          >
                            {PLASMA_THICKNESS_PRESETS.map((preset) => (
                              <option key={preset.value} value={preset.value}>
                                {preset.fraction} ({preset.mm})
                              </option>
                            ))}
                            <option value="custom">Custom thickness...</option>
                          </select>
                          {/* Custom thickness inputs (inches first, mm alongside) */}
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <div className="relative flex-1">
                              <SpinbuttonInput
                                min={0.03}
                                max={2.5}
                                step="any"
                                value={plasmaPlateThicknessIn}
                                onCommit={(val) => {
                                  setPlasmaPlateThicknessIn(Math.max(0.03, Math.min(2.5, val)));
                                }}
                                placeholder="in"
                                className="w-full px-2 py-0.5 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-white text-[11px] font-mono focus:border-[#e8a317] focus:outline-none"
                              />
                              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#888] pointer-events-none">
                                in
                              </span>
                            </div>
                            <div className="relative w-20">
                              <SpinbuttonInput
                                min={0.76}
                                max={63.5}
                                step="any"
                                decimals={2}
                                value={+(plasmaPlateThicknessIn * 25.4).toFixed(2)}
                                onCommit={(val) => {
                                  const inVal = +(val / 25.4).toFixed(4);
                                  setPlasmaPlateThicknessIn(Math.max(0.03, Math.min(2.5, inVal)));
                                }}
                                placeholder="mm"
                                className="w-full px-2 py-0.5 pr-6 rounded bg-[#16161a] border border-[#3a3a40] text-[#a8a29a] text-[11px] font-mono focus:border-[#e8a317] focus:outline-none"
                              />
                              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-[#666] pointer-events-none">
                                mm
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 3D Placement */}
                        <div className="flex flex-col gap-1 p-2 rounded bg-[#101014] border border-[#2a2a2e]">
                          <span className="font-semibold text-white">3D Placement</span>
                          <select
                            value={plasmaPlacement}
                            onChange={(e) =>
                              setPlasmaPlacement(e.target.value as 'front' | 'standalone')
                            }
                            className="w-full px-2 py-1 rounded bg-[#16161a] border border-[#3a3a40] text-white text-xs cursor-pointer"
                          >
                            <option value="front">Mount Ahead of Piece</option>
                            <option value="standalone">Center Floor Stage</option>
                          </select>
                          <span className="text-[10px] text-[#a8a29a] mt-1">
                            {plasmaPlacement === 'front'
                              ? 'Offset 1.5" in front of piece'
                              : 'Freestanding plate on shop floor'}
                          </span>
                        </div>
                      </div>

                      {/* Interactive Shop Measurement Tools (Tape, Calipers, Angle, Level + Inches & MM) */}
                      <ShopMeasurementTools
                        sectionTitle="Plasma Cut Precision Measuring Suite (Tape, Calipers, Angle Finder, Level)"
                        currentWidthIn={plasmaPlateWIn}
                        currentHeightIn={plasmaPlateHIn}
                        currentThicknessIn={plasmaPlateThicknessIn}
                        onApplyWidthIn={(w) => setPlasmaPlateWIn(w)}
                        onApplyHeightIn={(h) => setPlasmaPlateHIn(h)}
                        onApplyThicknessIn={(t) => setPlasmaPlateThicknessIn(t)}
                        compact
                      />

                      {/* Extended Plasma-Readiness Check Warnings & Open Shop Measurements */}
                      <div className="rounded-lg border border-[#2a2a2e] bg-[#0e0e12] p-3 space-y-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2 border-b border-[#222228] pb-1.5">
                          <span className="font-bold uppercase tracking-[0.06em] text-[#e2ded5] flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5 text-[#f59e0b]" aria-hidden="true" />
                            Plasma-Readiness Check (Torch Path &amp; Structural Steel):
                          </span>
                          <span className="text-[10px] text-[#a8a29a]">
                            Evaluates disconnected steel islands &amp; minimum bridge webs
                          </span>
                        </div>

                        {/* Floating Islands Flag & Warnings */}
                        {(() => {
                          const enclosedInText =
                            plasmaInputSource === 'type' ? detectEnclosedLetters(plasmaText) : [];
                          const islandCount = plasmaAnalysis?.islandCount ?? 0;
                          const hasFloatingIslands = islandCount > 0;
                          const hasUnbridgedLetters =
                            plasmaInputSource === 'type' &&
                            plasmaLetterStyle !== 'stencil' &&
                            enclosedInText.length > 0;

                          if (hasFloatingIslands || hasUnbridgedLetters) {
                            return (
                              <div className="rounded-md border border-rose-800/80 bg-rose-950/60 p-2.5 text-rose-200 space-y-1.5">
                                <div className="flex items-start gap-2">
                                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                                  <div className="space-y-1 flex-1">
                                    <div className="font-semibold text-xs text-rose-100">
                                      Floating Islands Warning: {islandCount} disconnected scrap island(s) detected!
                                    </div>
                                    {plasmaInputSource === 'type' && (
                                      <p className="text-[11px] leading-relaxed text-rose-200/90 m-0">
                                        Enclosed counters in letters{' '}
                                        <strong className="text-white font-mono">
                                          {enclosedInText.length > 0
                                            ? `(${enclosedInText.join(', ')})`
                                            : '(O, A, D, P, B, R, etc.)'}
                                        </strong>{' '}
                                        have unbridged centers that will fall straight out into the slag tray when plasma cut! Switch to{' '}
                                        <strong className="text-[#fde68a]">Stencil (Plasma-Friendly)</strong> style or add bridging tabs to tie letter centers to the plate.
                                      </p>
                                    )}
                                    {plasmaInputSource === 'draw' && (
                                      <p className="text-[11px] leading-relaxed text-rose-200/90 m-0">
                                        Fully closed cut loops leave disconnected steel islands that drop out on the table! Use the{' '}
                                        <strong className="text-white">Erase (Steel)</strong> tool to carve bridge openings in the path, or enable{' '}
                                        <strong className="text-[#fde68a]">Stencil-bridge islands</strong>.
                                      </p>
                                    )}
                                    {plasmaInputSource === 'upload' && (
                                      <p className="text-[11px] leading-relaxed text-rose-200/90 m-0">
                                        Enclosed black/white cut silhouettes will drop center steel pieces. Enable{' '}
                                        <strong className="text-[#fde68a]">Stencil-bridge islands</strong> or add tabs in your vector art before cutting.
                                      </p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      {plasmaInputSource === 'type' && plasmaLetterStyle !== 'stencil' && (
                                        <button
                                          type="button"
                                          onClick={() => setPlasmaLetterStyle('stencil')}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#141210] font-bold text-xs cursor-pointer shadow-sm"
                                        >
                                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                          Switch to Stencil (Plasma-Friendly)
                                        </button>
                                      )}
                                      {plasmaInputSource === 'draw' && !plasmaDrawBridgeIslands && (
                                        <button
                                          type="button"
                                          onClick={() => setPlasmaDrawBridgeIslands(true)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#141210] font-bold text-xs cursor-pointer shadow-sm"
                                        >
                                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                          Enable Stencil-Bridging
                                        </button>
                                      )}
                                      {plasmaInputSource === 'upload' && !plasmaBridgeIslands && (
                                        <button
                                          type="button"
                                          onClick={() => setPlasmaBridgeIslands(true)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#f59e0b] hover:bg-[#fbbf24] text-[#141210] font-bold text-xs cursor-pointer shadow-sm"
                                        >
                                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                          Enable Stencil-Bridging
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-200 font-semibold text-xs">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                              <span>0 floating islands detected — all steel geometry continuous with plate perimeter</span>
                            </div>
                          );
                        })()}

                        {/* Thin Web Check */}
                        <div className="flex flex-wrap items-center gap-2">
                          {plasmaAnalysis && plasmaAnalysis.thinWebCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/90 border border-amber-700 text-amber-200 font-semibold">
                              <AlertTriangle className="w-3 h-3 text-amber-400" aria-hidden="true" />
                              Thin web check: {plasmaAnalysis.thinWebCount} span(s) &lt; {PLASMA_PLACEHOLDER_MIN_WEB_IN}&quot; placeholder limit — inspect tabs to prevent torch blowout
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-200">
                              Webs ≥ {PLASMA_PLACEHOLDER_MIN_WEB_IN}&quot; placeholder ref
                            </span>
                          )}
                        </div>

                        {/* Standing rules: Kerf, minimum bridge/web, and nozzle amps MUST stay labeled NEEDING RAY'S MEASUREMENT */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[10px] text-[#fca5a5] pt-1 border-t border-[#2a2a2e]/60">
                          <div>Plasma Kerf Width: NEEDING RAY&apos;S MEASUREMENT</div>
                          <div>Min Bridge / Web Width: NEEDING RAY&apos;S MEASUREMENT</div>
                          <div>Nozzle Amps / IPM: NEEDING RAY&apos;S MEASUREMENT</div>
                        </div>
                      </div>

                      {/* Quick Direct Actions (Flows cleanly to DXF / Still PNG / Cut List) */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadDxf}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
                        >
                          <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Export DXF (CUT layer)
                        </button>
                        <button
                          type="button"
                          onClick={handleCaptureStill}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#2a2a2e] bg-[#18181b] text-[#f2efe8] hover:border-[#e8a317] text-xs font-semibold cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          Still PNG
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioTab('cutlist')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#38bdf8]/40 bg-[#0d1829] text-[#7dd3fc] text-xs font-semibold cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                          View in Cut List
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudioTab('submittal')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#c9883d]/60 bg-[#241a0e] hover:border-[#e8a317] text-[#e8a317] text-xs font-semibold cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          View Technical Drawing
                        </button>
                      </div>
                    </div>

                    {/* Diagnostic Preview Canvas */}
                    <div className="rounded-lg border border-[#2a2a2e] bg-[#0a0b0e] p-2 space-y-1.5 text-center">
                      {plasmaAnalysis?.previewDataUrl ? (
                        <img
                          src={plasmaAnalysis.previewDataUrl}
                          alt={`Plasma cutout readiness preview for ${plasmaAnalysis.label}`}
                          className="w-full h-28 object-contain rounded border border-[#2a2a2e] bg-[#0e131c]"
                        />
                      ) : (
                        <div className="h-28 flex items-center justify-center text-[11px] text-[#a8a29a]">
                          Upload an image or type letters to preview cutout loops
                        </div>
                      )}
                      <div className="text-[10px] text-[#a8a29a] tabular-nums">
                        {plasmaAnalysis
                          ? `${plasmaAnalysis.loopsNorm.length} closed cutout loop(s) · ${plasmaAnalysis.openVoidPercent}% open`
                          : 'Waiting for cutout input'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeFabricateTool === 'weld' && (
                <div className="space-y-2 text-xs text-[#e2ded5]">
                  <div className="flex flex-wrap gap-1.5">
                    {(['MIG', 'TIG-Alum', 'TIG-Steel', 'Stick'] as const).map((proc) => (
                      <button
                        key={proc}
                        type="button"
                        onClick={() => setWeldProcess(proc)}
                        className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                          weldProcess === proc
                            ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                            : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e]'
                        }`}
                      >
                        {proc}
                      </button>
                    ))}
                  </div>
                  <p className="m-0">
                    {weldProcess === 'MIG'
                      ? 'MIG reference: ER70S-6 wire + 75/25 Ar/CO2. Weld first, machine/drill last.'
                      : weldProcess === 'TIG-Alum'
                        ? 'TIG Aluminum reference: ER4043/5356 filler, AC balance to break the oxide crust (~3,700°F).'
                        : weldProcess === 'TIG-Steel'
                          ? 'TIG Steel reference: DCEN polarity, tight arc length, tack & back-step to limit distortion.'
                          : 'Stick reference: outdoor wind tolerance & heavy plate; Ni99/Ni55 with preheat for cast iron.'}
                  </p>
                  <p className="m-0 text-[11px] text-[#fca5a5]">
                    Shop welder amperage, gas CFH, and governing AWS code: NEEDING RAY&apos;S MEASUREMENT.
                  </p>
                </div>
              )}

              {activeFabricateTool === 'grind' && (
                <div className="space-y-2 text-xs text-[#e2ded5]">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: '40-flap', label: '40 Grit Flap (Heavy Bead)' },
                        { id: '60-flap', label: '60 Grit Flap (Blend)' },
                        { id: '80-flap', label: '80 Grit (Pre-Powder)' },
                        { id: '120-finish', label: '120 Grit (Brushed Look)' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGrindGrit(g.id)}
                        className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                          grindGrit === g.id
                            ? 'bg-[#c9883d] text-[#141210] border-[#e8a317]'
                            : 'bg-[#18181b] text-[#cfc9bf] border-[#2a2a2e]'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <p className="m-0 text-[11px] text-[#fca5a5]">
                    Exposed weld blend class &amp; mill-scale prep target before finish: NEEDING RAY&apos;S MEASUREMENT.
                  </p>
                </div>
              )}

              {activeFabricateTool === 'drill' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#e2ded5]">
                  <label className="flex flex-col gap-1">
                    <span>
                      Hole Diameter: <strong>{drillDiaIn.toFixed(3)}&quot;</strong> ({(drillDiaIn * 25.4).toFixed(2)} mm)
                    </span>
                    <input
                      type="range"
                      min={0.125}
                      max={1.0}
                      step={0.0625}
                      value={drillDiaIn}
                      onChange={(e) => setDrillDiaIn(+e.target.value)}
                      className="accent-[#e8a317]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>
                      Concept SFM ({drillSfm}) → Calc RPM:{' '}
                      <strong>{Math.round((drillSfm * 3.82) / Math.max(0.0625, drillDiaIn))} RPM</strong>
                    </span>
                    <input
                      type="range"
                      min={40}
                      max={250}
                      step={5}
                      value={drillSfm}
                      onChange={(e) => setDrillSfm(+e.target.value)}
                      className="accent-[#e8a317]"
                    />
                  </label>
                  <p className="m-0 sm:col-span-2 text-[11px] text-[#fca5a5]">
                    Actual drill press pulley speeds, cutter rack &amp; alloy on hand: NEEDING RAY&apos;S MEASUREMENT.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Main Viewport Canvas Container */}
          <div
            onDragOver={handleViewportDragOver}
            onDragLeave={handleViewportDragLeave}
            onDrop={handleViewportDrop}
            className={`relative w-full rounded-lg overflow-hidden border bg-[#101012] transition-colors ${
              isPhotoDragActive && is3DViewportActive
                ? 'border-[#e8a317] ring-2 ring-[#e8a317]/60'
                : 'border-[#2a2a2e]'
            }`}
          >
            {is3DViewportActive && !webglFailed && stageBackdropMode === 'photo' && stageBackdropUrl && (
              <img
                src={stageBackdropUrl}
                alt={stageBackdropLabel || '3D Live Portal background'}
                className="pointer-events-none absolute inset-0 z-0 w-full h-full object-contain bg-[#09090b]"
              />
            )}
            {is3DViewportActive && !webglFailed && stageBackdropMode === 'camera' && (
              <video
                ref={stageVideoRef}
                playsInline
                muted
                autoPlay
                className="pointer-events-none absolute inset-0 z-0 w-full h-full object-contain bg-[#09090b]"
              />
            )}
            {is3DViewportActive &&
              !webglFailed &&
              (stageBackdropMode === 'photo' || stageBackdropMode === 'camera') &&
              stageBackdropDim > 0 && (
                <div
                  aria-hidden="true"
                  style={{
                    backgroundColor: `rgba(0, 0, 0, ${Math.min(0.85, stageBackdropDim / 100)})`,
                  }}
                  className="pointer-events-none absolute inset-0 z-[1]"
                />
              )}
            <canvas
              ref={canvas3dRef}
              aria-label="Interactive 3D model of your configured ironwork. Drag to rotate, or tap any part to color or place accents."
              className={`relative z-10 w-full h-[320px] sm:h-[440px] lg:h-[500px] ${
                is3DViewportActive && !webglFailed ? 'block' : 'hidden'
              }`}
            />
            {is3DViewportActive && !webglFailed && leftPierMaskPct > 0 && (
              <div
                aria-hidden="true"
                style={{ width: `${leftPierMaskPct}%` }}
                className="pointer-events-none absolute inset-y-0 left-0 z-[15] bg-[#0c0d10]/90 border-r border-[#c9883d]/40"
              />
            )}
            {is3DViewportActive && !webglFailed && rightPierMaskPct > 0 && (
              <div
                aria-hidden="true"
                style={{ width: `${rightPierMaskPct}%` }}
                className="pointer-events-none absolute inset-y-0 right-0 z-[15] bg-[#0c0d10]/90 border-l border-[#c9883d]/40"
              />
            )}
            <canvas
              ref={canvas3dDrawRef}
              onPointerDown={handle3DDrawDown}
              onPointerMove={handle3DDrawMove}
              onPointerUp={handle3DDrawUp}
              onPointerCancel={handle3DDrawUp}
              aria-label="Freehand drawing overlay on 3D view"
              className={`absolute inset-0 z-20 w-full h-full ${
                is3DViewportActive && !webglFailed ? 'block' : 'hidden'
              } ${
                interactionMode === 'draw'
                  ? 'pointer-events-auto cursor-crosshair touch-none'
                  : 'pointer-events-none'
              }`}
            />
            <div className={`relative w-full ${is2DView ? 'block' : 'hidden'}`}>
              <canvas
                ref={blueprintCanvasRef}
                width={1100}
                height={740}
                onPointerDown={handle2DCanvasDown}
                onPointerMove={handle2DCanvasMove}
                onPointerUp={handle2DCanvasUp}
                onPointerCancel={handle2DCanvasUp}
                aria-label={
                  uploadedPhoto
                    ? 'Uploaded photo 2D elevation shaded by luminance relief with touch dimensioning'
                    : '2D technical elevation drawing, thickness callouts, color legend, materials list, and isometric view of your configured piece'
                }
                className={`w-full h-auto bg-[#1b3a6b] block ${
                  interactionMode === 'draw'
                    ? 'cursor-crosshair touch-none'
                    : uploadedPhoto
                      ? photo2DMode === 'add' || photo2DMode === 'calibrate'
                        ? 'cursor-crosshair touch-manipulation'
                        : 'touch-manipulation'
                      : interactionMode === 'accent'
                        ? 'cursor-pointer'
                        : ''
                }`}
              />

              {/* Touch-first interactive endpoint/midpoint handles & delete controls for uploaded photo 2D dimensions */}
              {is2DView &&
                uploadedPhoto &&
                photoReliefEntry &&
                interactionMode !== 'draw' && (
                  <div className="pointer-events-none absolute inset-0">
                    {(() => {
                      const pRect = getUploadedPhoto2DRect(
                        photoReliefEntry.aspect,
                      );
                      return (uploadedPhoto.dimensions || []).map((dim, idx) => {
                        const left1 = ((pRect.x + dim.x1 * pRect.w) / 1100) * 100;
                        const top1 = ((pRect.y + dim.y1 * pRect.h) / 740) * 100;
                        const left2 = ((pRect.x + dim.x2 * pRect.w) / 1100) * 100;
                        const top2 = ((pRect.y + dim.y2 * pRect.h) / 740) * 100;
                        const leftM = (left1 + left2) / 2;
                        const topM = (top1 + top2) / 2;
                        return (
                          <div key={dim.id} className="contents">
                            <button
                              type="button"
                              aria-label={`Drag dimension #${idx + 1} start point`}
                              onPointerDown={(e) =>
                                startPhotoHandleDrag('p1', dim, e)
                              }
                              onPointerMove={movePhotoHandleDrag}
                              onPointerUp={endPhotoHandleDrag}
                              onPointerCancel={endPhotoHandleDrag}
                              style={{ left: `${left1}%`, top: `${top1}%` }}
                              className="pointer-events-auto touch-none absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing bg-transparent border-0 p-0"
                            >
                              <span className="w-4 h-4 rounded-full bg-[#f59e0b] border-2 border-[#0b1526] shadow-md block" />
                            </button>

                            <button
                              type="button"
                              aria-label={`Drag dimension #${idx + 1} end point`}
                              onPointerDown={(e) =>
                                startPhotoHandleDrag('p2', dim, e)
                              }
                              onPointerMove={movePhotoHandleDrag}
                              onPointerUp={endPhotoHandleDrag}
                              onPointerCancel={endPhotoHandleDrag}
                              style={{ left: `${left2}%`, top: `${top2}%` }}
                              className="pointer-events-auto touch-none absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing bg-transparent border-0 p-0"
                            >
                              <span className="w-4 h-4 rounded-full bg-[#f59e0b] border-2 border-[#0b1526] shadow-md block" />
                            </button>

                            <div
                              style={{
                                left: `${leftM}%`,
                                top: `calc(${topM}% + 14px)`,
                              }}
                              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1"
                            >
                              <button
                                type="button"
                                aria-label={`Drag to move dimension #${idx + 1}`}
                                onPointerDown={(e) =>
                                  startPhotoHandleDrag('move', dim, e)
                                }
                                onPointerMove={movePhotoHandleDrag}
                                onPointerUp={endPhotoHandleDrag}
                                onPointerCancel={endPhotoHandleDrag}
                                className="touch-none w-7 h-7 rounded-full bg-[#101c33]/95 border border-[#f59e0b] text-[#fde68a] flex items-center justify-center cursor-grab active:cursor-grabbing shadow"
                              >
                                <Move className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete dimension #${idx + 1}`}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeletePhotoDimension(dim.id);
                                }}
                                className="touch-none w-7 h-7 rounded-full bg-[#1c1212]/95 border border-[#f87171] text-[#fca5a5] hover:bg-[#7f1d1d] hover:text-white flex items-center justify-center cursor-pointer shadow"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
            </div>

            {/* Dedicated Technical Drawing View (Front Elevation Sheet) */}
            {isTechView && (
              <div className="bg-[#0f274d] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display uppercase tracking-[0.1em] text-sm text-[#e8a317] m-0">
                      Technical Drawing — Front Elevation
                    </h4>
                    <p className="text-[11px] text-[#bae6fd] m-0">
                      Scale: not to scale — dimensions in feet/inches as
                      labelled
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadTechnicalPng}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Download PNG
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTechnicalPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#e8a317]/70 bg-[#101c33] hover:border-[#e8a317] text-[#e8a317] font-bold text-xs cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Download PDF
                    </button>
                  </div>
                </div>

                {/* Live Computed Specs Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Overall Dimensions
                    </span>
                    <strong className="text-white tabular-nums">
                      {formatFeetInches(config.width)} W ×{' '}
                      {formatFeetInches(config.height)} H
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Pickets &amp; Spacing
                    </span>
                    <strong className="text-white tabular-nums">
                      {picketStats.supportsPickets
                        ? `${picketStats.totalPickets} @ ${config.picketSpacing}" O.C.`
                        : 'None'}
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Stock Callouts
                    </span>
                    <strong className="text-white">
                      {activeSupplierSpecs.picketOpt.inches}&Prime; picket ·{' '}
                      {activeSupplierSpecs.barOpt.inches}&Prime; rail
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Picket Accents
                    </span>
                    <strong className="text-[#e8a317] tabular-nums">
                      Knuckles: {picketStats.accentCounts.knuckle} · Emblems:{' '}
                      {picketStats.accentCounts.emblem} · Leaves:{' '}
                      {picketStats.accentCounts.leaf}
                    </strong>
                  </div>
                </div>

                <canvas
                  ref={techCanvasRef}
                  width={1100}
                  height={740}
                  aria-label="Live technical front elevation drawing with dimensions, picket spacing, stock thicknesses, and BOM"
                  className="w-full h-auto rounded border border-white/20 bg-[#0f274d] block"
                />
              </div>
            )}

            {/* Dedicated Isometric Blueprint View */}
            {isIsoView && (
              <div className="bg-[#12294e] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display uppercase tracking-[0.1em] text-sm text-[#e8a317] m-0">
                      {uploadedPhoto
                        ? `Uploaded photo — Isometric View · ${uploadedPhoto.fileName}`
                        : 'Isometric Blueprint View — 3D Projection'}
                    </h4>
                    <p className="text-[11px] text-[#bae6fd] m-0">
                      {uploadedPhoto
                        ? '3D interpretation of your photo — not a true scan; the back side is not captured.'
                        : 'Live 30° isometric projection with Width, Height, and Depth callouts & materials list'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadIsometricPng}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Download PNG
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadIsometricPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#e8a317]/70 bg-[#101c33] hover:border-[#e8a317] text-[#e8a317] font-bold text-xs cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Download PDF
                    </button>
                  </div>
                </div>

                <canvas
                  ref={isoCanvasRef}
                  width={1100}
                  height={740}
                  aria-label={
                    uploadedPhoto
                      ? 'Uploaded photo isometric relief view with luminance depth'
                      : 'Dedicated Isometric Blueprint View showing live 3D projection, axis dimensions, accents, and materials'
                  }
                  className="w-full h-auto rounded border border-white/20 bg-[#12294e] block"
                />
              </div>
            )}

            {/* Dedicated Material Cut List & Assembly Schematic View */}
            {isCutListView && (
              <div className="bg-[#0d213f] p-3 sm:p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display uppercase tracking-[0.1em] text-sm text-[#e8a317] m-0 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4" aria-hidden="true" />
                      Material Cut List &amp; Assembly Schematic
                    </h4>
                    <p className="text-[11px] text-[#bae6fd] m-0 mt-0.5">
                      {!config.hasPiece
                        ? 'No pieces yet. Select a piece type (Gate, Railing, etc.) or click "Load sample gate" to generate your itemized cut list and assembly schematic.'
                        : `Exploded callout schematic (A–${detailedCutList.items[detailedCutList.items.length - 1]?.tag || 'Z'}) paired with every steel profile, panel, cap, leaf, hardware piece, and finish consumable needed to build this ${PIECES[config.piece].label.toLowerCase()}.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!config.hasPiece}
                      onClick={handleDownloadCutListPng}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold ${
                        !config.hasPiece
                          ? 'bg-[#c9883d]/40 text-[#141210]/60 cursor-not-allowed'
                          : 'bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] cursor-pointer'
                      }`}
                      title={!config.hasPiece ? 'Configure a piece first or click "Load sample gate" to export' : undefined}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Schematic PNG
                    </button>
                    <button
                      type="button"
                      disabled={!config.hasPiece}
                      onClick={handleDownloadCutListPdf}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-bold ${
                        !config.hasPiece
                          ? 'border-[#e8a317]/30 bg-[#101c33]/40 text-[#e8a317]/40 cursor-not-allowed'
                          : 'border-[#e8a317]/70 bg-[#101c33] hover:border-[#e8a317] text-[#e8a317] cursor-pointer'
                      }`}
                      title={!config.hasPiece ? 'Configure a piece first or click "Load sample gate" to export' : undefined}
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Cut List PDF
                    </button>
                    <button
                      type="button"
                      disabled={!config.hasPiece}
                      onClick={handleDownloadCutListCsv}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-bold ${
                        !config.hasPiece
                          ? 'border-white/10 bg-[#0a1830]/40 text-[#bae6fd]/40 cursor-not-allowed'
                          : 'border-white/25 bg-[#0a1830] hover:border-[#7dd3fc] text-[#bae6fd] cursor-pointer'
                      }`}
                      title={!config.hasPiece ? 'Configure a piece first or click "Load sample gate" to export' : undefined}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Export CSV
                    </button>
                  </div>
                </div>

                {/* Mill Stock & Order Totals KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Itemized Cut Lines
                    </span>
                    <strong className="text-white tabular-nums">
                      {detailedCutList.totals.lineItems} materials &amp; kits
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Total Linear Stock
                    </span>
                    <strong className="text-[#e8a317] tabular-nums">
                      {detailedCutList.totals.linearFeet} ln ft (~
                      {detailedCutList.totals.estimated20FtSticks} × 20&prime; sticks)
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Sheet / Plate Area
                    </span>
                    <strong className="text-white tabular-nums">
                      {detailedCutList.totals.sheetSqFt} sq ft
                    </strong>
                  </div>
                  <div className="rounded bg-[#0a1830] border border-white/15 px-2.5 py-1.5">
                    <span className="block text-[10px] text-[#93c5fd]">
                      Hardware, Caps &amp; Leaves
                    </span>
                    <strong className="text-white tabular-nums">
                      {detailedCutList.totals.fittingsCount} pcs ·{' '}
                      {detailedCutList.supplierName}
                    </strong>
                  </div>
                </div>

                {/* 3D Printing & Fabrication Files */}
                <div className="rounded-lg border border-[#c9883d]/50 bg-[#141210] p-3 space-y-2.5">
                  <h5 className="font-display uppercase tracking-[0.1em] text-xs text-[#e8a317] m-0 flex items-center gap-2">
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    3D Printing &amp; Fabrication Files
                  </h5>
                  <p className="text-[11px] text-[#cfc9bf] m-0">
                    Upload a file to 3D print or cut — STL, DXF, OBJ, STEP,
                    SVG, or a photo or drawing. Each format is handled plainly
                    below. Files stay in your browser; nothing is sent to a
                    printer or uploaded anywhere. When you send the quote, the
                    file name, format, and your choice below go to Ray by email
                    so he can review it.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {[
                      {
                        fmt: 'STL · OBJ · GLB · GLTF · 3MF · PLY · FBX',
                        what: 'Loads in 3D as a printable mesh preview',
                      },
                      {
                        fmt: 'DXF',
                        what: '2D cut outline for plasma / CNC',
                      },
                      {
                        fmt: 'SVG',
                        what: 'Vector cut outline',
                      },
                      {
                        fmt: 'STEP · IGES · DWG',
                        what: 'Stored as reference — Ray reviews it; needs conversion',
                      },
                      {
                        fmt: 'JPG · PNG · PDF',
                        what: 'Photo / drawing reference — relief + cut outline',
                      },
                    ].map((row) => (
                      <div
                        key={row.fmt}
                        className="rounded border border-white/10 bg-[#101012] px-2.5 py-1.5"
                      >
                        <span className="block font-semibold text-[#e8c97a]">
                          {row.fmt}
                        </span>
                        <span className="text-[#a8a29a]">{row.what}</span>
                      </div>
                    ))}
                  </div>
                  <input
                    type="file"
                    onChange={handleStudioFileUpload}
                    className="block w-full text-xs text-[#cfc9bf] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#c9883d]/70 file:bg-[#1c1a16] file:text-[#e8a317] file:text-xs file:font-semibold file:cursor-pointer cursor-pointer"
                    aria-label="Upload a 3D printing or fabrication file"
                  />
                  {config.sampleArt && (
                    <div className="rounded border border-[#c9883d]/40 bg-[#1c1a16] px-2.5 py-2 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#e8c97a] break-all">
                          {config.sampleArt.fileName}
                        </span>
                        <button
                          type="button"
                          onClick={clearSampleArt}
                          className="text-[11px] text-[#a8a29a] hover:text-[#e8a317] underline cursor-pointer"
                        >
                          Remove file
                        </button>
                      </div>
                      <p className="text-[11px] text-[#cfc9bf] m-0">
                        {sampleArtSize !== null
                          ? `${formatFileSize(sampleArtSize)} · `
                          : ''}
                        {(config.sampleArt.fileExt ?? '').toUpperCase()} ·{' '}
                        {config.sampleArt.kind === 'model3d'
                          ? 'Loaded in 3D as a printable mesh preview.'
                          : config.sampleArt.kind === 'dxf' ||
                              config.sampleArt.kind === 'svg'
                            ? `${config.sampleArt.cutSegments?.length ?? 0} outline segments ready for the cut pattern.`
                            : config.sampleArt.kind === 'photo'
                              ? 'Reference preview with 3D relief heightmap and cut outline.'
                              : 'Stored as a reference — Ray reviews it; needs conversion to use in the model.'}
                      </p>
                    </div>
                  )}
                  <div>
                    <span className="block text-[11px] font-semibold text-[#e8c97a] mb-1.5">
                      What should Ray do with this file?
                    </span>
                    <div
                      className="grid grid-cols-3 gap-1.5"
                      role="radiogroup"
                      aria-label="Fabrication file intent"
                    >
                      {(
                        [
                          { id: 'print', label: '3D print it' },
                          { id: 'cut', label: 'Cut from file' },
                          { id: 'reference', label: 'Reference for Ray' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={fabIntent === opt.id}
                          onClick={() => setFabIntent(opt.id)}
                          className={`py-1.5 px-2 rounded text-xs font-semibold cursor-pointer transition-colors ${
                            fabIntent === opt.id
                              ? 'bg-[#c9883d] text-[#141210]'
                              : 'text-[#cfc9bf] hover:text-[#f2efe8] border border-[#2a2a2e]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>


                {/* Schematic Blueprint Canvas */}
                <canvas
                  ref={cutListCanvasRef}
                  width={1100}
                  height={740}
                  aria-label="Material Cut List and Exploded Assembly Schematic with callout tags matching itemized build materials"
                  className="w-full h-auto rounded border border-white/20 bg-[#0d213f] block"
                />

                {/* Full Interactive Itemized Cut List Table */}
                <div className="rounded-lg border border-white/20 bg-[#08162b] overflow-hidden">
                  <div className="px-3 py-2 border-b border-white/15 flex flex-wrap items-center justify-between gap-2 bg-[#0a1c36]">
                    <span className="font-display uppercase tracking-[0.08em] text-xs text-[#e8a317]">
                      {!config.hasPiece
                        ? 'Itemized Build Cut List — Empty Workspace (No pieces active)'
                        : `Complete Itemized Build Cut List — ${PIECES[config.piece].label} (${detailedCutList.finishSpec})`}
                    </span>
                    <span className="text-[11px] text-[#93c5fd]">
                      Tags match exploded callout balloons on schematic above
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/15 text-[10px] uppercase tracking-[0.06em] text-[#93c5fd] bg-[#0a1830]">
                          <th className="py-2 px-2.5">Tag</th>
                          <th className="py-2 px-2.5">Category</th>
                          <th className="py-2 px-2.5">Component</th>
                          <th className="py-2 px-2.5">Material / Stock Profile</th>
                          <th className="py-2 px-2.5">Qty</th>
                          <th className="py-2 px-2.5">Cut Length / Size</th>
                          <th className="py-2 px-2.5">Total</th>
                          <th className="py-2 px-2.5">Fabrication Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {detailedCutList.items.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 px-4 text-center text-[#93c5fd]">
                              <div className="max-w-md mx-auto space-y-2">
                                <p className="font-semibold text-sm text-[#bae6fd]">No pieces yet</p>
                                <p className="text-xs text-[#7dd3fc]">
                                  Select a piece from the controls above or click &ldquo;Load sample gate&rdquo; to populate the itemized cut lines, stock profiles, and fabrication notes.
                                </p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          detailedCutList.items.map((row) => (
                            <tr
                              key={row.tag}
                              className="hover:bg-white/[0.04] transition-colors"
                            >
                              <td className="py-2 px-2.5">
                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#e8a317] text-[#101012] font-bold text-[11px]">
                                  {row.tag}
                                </span>
                              </td>
                              <td className="py-2 px-2.5 text-[#7dd3fc] whitespace-nowrap font-medium">
                                {row.category}
                              </td>
                              <td className="py-2 px-2.5 text-white font-semibold">
                                {row.part}
                              </td>
                              <td className="py-2 px-2.5 text-[#e2e8f0]">
                                {row.stockProfile}
                              </td>
                              <td className="py-2 px-2.5 text-[#fef3c7] font-semibold whitespace-nowrap tabular-nums">
                                {row.qty}
                              </td>
                              <td className="py-2 px-2.5 text-white whitespace-nowrap tabular-nums">
                                {row.cutLength}
                              </td>
                              <td className="py-2 px-2.5 text-[#7dd3fc] font-semibold whitespace-nowrap tabular-nums">
                                {row.totalMeasure}
                              </td>
                              <td className="py-2 px-2.5 text-[#cbd5e1]">
                                {row.notes}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Slim Floating "Show menus" pill at top-left edge above the 3D viewport when menus are retracted */}
            {menusHidden && !(isDeskewView || isSubmittalView || isToolingView) && (
              <button
                type="button"
                onClick={() => setMenusHidden(false)}
                aria-label="Show menus (or press H)"
                title="Show menus and docks (Shortcut: H)"
                className="no-print pointer-events-auto absolute top-3 left-3 z-[60] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e8a317] hover:bg-[#f5b93a] text-[#141210] font-bold text-xs shadow-lg border border-[#141210]/40 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Show menus</span>
                <span className="px-1.5 py-0.5 rounded bg-[#141210]/15 font-mono text-[10px]">
                  H
                </span>
              </button>
            )}

            {is3DViewportActive && !webglFailed && (
              <div
                className={`pointer-events-none absolute left-3 z-30 px-2.5 py-1 rounded bg-[#101012]/80 border border-[#2a2a2e] text-[11px] text-[#cfc9bf] ${
                  menusHidden ? 'top-12' : 'top-3'
                }`}
              >
                {interactionMode === 'draw'
                  ? 'Mode: Draw — sketch directly with pen, mouse, or touch'
                  : uploadedPhoto
                    ? 'Tip: Drag to orbit & scroll to zoom the 3D photo relief'
                    : !config.hasPiece
                      ? 'Workspace: Empty space — select a piece above or click "Load sample gate" to begin'
                      : interactionMode === 'accent'
                        ? 'Mode: Place Accents — tap a picket, then pick Knuckle / Emblem / Leaf'
                        : interactionMode === 'select'
                          ? 'Mode: Select — tap a part to color or tap a picket'
                          : 'Tip: Drag to rotate · Tap any part to select for Touch-to-Color'}
              </div>
            )}
            {is3DViewportActive && !webglFailed && uploadedPhoto && (
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 sm:right-auto sm:max-w-lg">
                <div className="pointer-events-auto bg-[#101012]/90 border border-[#c9883d]/75 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-bold text-[#e8a317] m-0 truncate">
                      Uploaded photo — 3D interpretation · {uploadedPhoto.fileName}
                    </p>
                    <p className="text-[11px] text-[#e2ded5] m-0 leading-snug">
                      3D interpretation of your photo — not a true scan; the back side is not captured.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveUploadedPhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#4a2b2b] bg-[#1c1212] hover:border-[#f87171] text-[#fca5a5] text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    Remove photo
                  </button>
                </div>
              </div>
            )}
            {is3DViewportActive && isPhotoDragActive && (
              <div className="pointer-events-none absolute inset-0 z-30 bg-[#101012]/80 flex items-center justify-center p-4">
                <div className="border-2 border-dashed border-[#e8a317] rounded-xl px-6 py-4 text-center">
                  <p className="font-display uppercase tracking-[0.12em] text-sm text-[#e8a317] m-0">
                    Drop photo to build 3D relief model
                  </p>
                  <p className="text-xs text-[#d5cfc5] m-0 mt-1">
                    Stays in your browser — never uploaded to any server
                  </p>
                </div>
              </div>
            )}
            {is3DViewportActive && webglFailed && (
              <div className="p-8 text-center text-[#cfc9bf]">
                <p className="mb-3">
                  The 3D viewer could not initialize in this browser. Switch to
                  the 2D Blueprint view or use the technical drawings below —
                  you can still configure your piece, download DXF/Blueprint,
                  and send a quote request.
                </p>
                <button
                  type="button"
                  onClick={() => setStudioTab('2d')}
                  className="px-4 py-2 rounded-lg bg-[#c9883d] text-[#141210] font-bold text-sm cursor-pointer"
                >
                  Open 2D Blueprint
                </button>
              </div>
            )}
          </div>

          {/* Live Configuration Readout */}
          <p className="font-display tracking-[0.05em] text-[#e8a317] text-base sm:text-lg m-0 tabular-nums">
            {uploadedPhoto && (is3DViewportActive || is2DView || isIsoView)
              ? `Uploaded photo — 3D interpretation · ${uploadedPhoto.fileName} (not a true scan; the back side is not captured)`
              : !config.hasPiece
                ? 'Empty workspace — Select a piece above or click "Load sample gate" to begin'
                : describeConfig(config)}
          </p>

          {/* Viewport Playback & Freeze View Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={config.turntable}
              disabled={!is3DViewportActive || webglFailed || config.frozenView}
              onClick={() =>
                setConfig((prev) => ({ ...prev, turntable: !prev.turntable }))
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#cfc9bf]/60 text-sm font-semibold text-white hover:border-[#e8a317] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {config.turntable ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  Pause Turntable
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  Play Turntable
                </>
              )}
            </button>

            <button
              type="button"
              aria-pressed={config.frozenView}
              disabled={!is3DViewportActive || webglFailed}
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  frozenView: !prev.frozenView,
                }))
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                config.frozenView
                  ? 'border-[#e8a317] bg-[#e8a317] text-[#141210]'
                  : 'border-[#c9883d]/60 bg-[#141416] text-[#e8a317] hover:border-[#e8a317]'
              }`}
            >
              {config.frozenView ? (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Unfreeze 3D View
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                  Freeze 3D View
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              disabled={!is3DViewportActive || webglFailed}
              onClick={() => sceneRef.current?.zoomBy(0.8)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#cfc9bf]/60 text-sm font-semibold text-white hover:border-[#e8a317] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
              Zoom in
            </button>

            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              disabled={!is3DViewportActive || webglFailed}
              onClick={() => sceneRef.current?.zoomBy(1.25)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#cfc9bf]/60 text-sm font-semibold text-white hover:border-[#e8a317] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <ZoomOut className="w-4 h-4" aria-hidden="true" />
              Zoom out
            </button>

            <button
              type="button"
              aria-label="Reset 3D view"
              title="Reset 3D view to the default camera"
              disabled={!is3DViewportActive || webglFailed}
              onClick={() => sceneRef.current?.resetView()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#cfc9bf]/60 text-sm font-semibold text-white hover:border-[#e8a317] hover:text-[#e8a317] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset view
            </button>

            <label className="inline-flex items-center gap-2 text-sm text-[#d5cfc5] cursor-pointer ml-auto">
              <input
                type="checkbox"
                checked={config.simple}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, simple: e.target.checked }))
                }
                className="w-4 h-4 accent-[#c9883d]"
              />
              Simple mode
            </label>
          </div>

          {/* Live-Action Site Stage & Art-Insert Panel Controls (Collapsible when menusHidden) */}
          {!menusHidden && is3DViewportActive && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {/* Live-Action Site Stage Backdrop Picker, Portfolio 12 + 2 Diagrams, Blank Insert Area & Calibration */}
              <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-3.5 space-y-3">
                <input
                  ref={stagePhotoInputRef}
                  type="file"
                  onChange={handleStagePhotoUpload}
                  aria-label="Insert image into portal background slot"
                  className="hidden"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display uppercase tracking-[0.12em] text-xs text-[#e8a317] m-0">
                    Live-Action Site Stage &amp; Background
                  </h4>
                  <span className="text-[11px] text-[#a8a29a] truncate max-w-[230px]">
                    {stageBackdropMode === 'photo' && stageBackdropLabel
                      ? stageBackdropLabel
                      : stageBackdropMode === 'camera'
                        ? 'Live Device Camera'
                        : stageBackdropMode === 'dark'
                          ? 'Plain Dark Studio'
                          : 'Courtyard Sky'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStageBackdropMode('courtyard');
                      setStageBackdropOrigin('courtyard');
                    }}
                    className={`px-2.5 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                      stageBackdropMode === 'courtyard'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    Courtyard Sky
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageBackdropMode('dark');
                      setStageBackdropOrigin('dark');
                    }}
                    className={`px-2.5 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                      stageBackdropMode === 'dark'
                        ? 'bg-[#c9883d] text-[#141210] border-[#c9883d]'
                        : 'bg-[#101012] text-[#cfc9bf] border-[#2a2a2e] hover:border-[#c9883d]/60'
                    }`}
                  >
                    Plain Dark
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortfolioModalTarget('stage-backdrop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                      stageBackdropMode === 'photo' && stageBackdropOrigin === 'portfolio'
                        ? 'bg-[#38bdf8] text-[#091526] border-[#38bdf8]'
                        : 'bg-[#0d1829] text-[#7dd3fc] border-[#38bdf8]/45 hover:border-[#38bdf8]'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Choose from my portfolio ({allPortfolioPhotos.length})
                  </button>
                  {stageBackdropMode === 'camera' ? (
                    <button
                      type="button"
                      onClick={handleStopLiveCamera}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#f87171]/60 bg-[#1c1212] text-xs font-semibold text-[#fca5a5] cursor-pointer"
                    >
                      <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
                      Stop Camera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleStartLiveCamera()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#2a2a2e] bg-[#101012] text-xs font-semibold text-[#cfc9bf] hover:border-[#38bdf8] hover:text-[#7dd3fc] cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      Live Camera
                    </button>
                  )}
                </div>

                {cameraError && (
                  <p className="text-[11px] text-[#fca5a5] m-0">{cameraError}</p>
                )}

                {/* 12 Recommended Portal Backgrounds + 1 Blank Insert Area Slot */}
                <div className="space-y-2 pt-1 border-t border-[#2a2a2e]">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#cfc9bf]">
                      Ray&apos;s Artist Portfolio · Portal Backgrounds ({portalBackgrounds.length})
                    </span>
                    <span className="text-[10px] text-[#a8a29a]">
                      Uncropped real photos · + 1 Blank Insert Slot
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
                    {portalBackgrounds.map((entry) => {
                      const isActive =
                        stageBackdropMode === 'photo' && stageBackdropUrl === entry.url;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => selectPortfolioStageBackground(entry)}
                          className={`group flex flex-col rounded-lg border text-left overflow-hidden bg-[#101012] transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#e8a317] ring-1 ring-[#e8a317]'
                              : 'border-[#2a2a2e] hover:border-[#e8a317]/80'
                          }`}
                        >
                          <div className="relative w-full aspect-[4/3] bg-[#09090b] flex items-center justify-center p-1">
                            <img
                              src={entry.url}
                              alt={entry.alt}
                              loading="lazy"
                              className="max-w-full max-h-full w-auto h-auto object-contain"
                            />
                            {isActive && (
                              <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#e8a317] text-[#141210] text-[9px] font-bold">
                                <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                Active
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 space-y-0.5">
                            <p className="text-[10px] font-semibold text-[#f2efe8] group-hover:text-[#e8a317] leading-tight m-0 line-clamp-2">
                              {entry.pieceName}
                            </p>
                            <span className="block text-[9px] text-[#a8a29a]">
                              {entry.fileName}
                            </span>
                          </div>
                        </button>
                      );
                    })}

                    {/* Blank Insert Area Slot (sits alongside portfolio picks; never clears an already-picked portfolio background) */}
                    {!deviceSlotBackdrop ? (
                      <button
                        type="button"
                        onClick={() => stagePhotoInputRef.current?.click()}
                        className="group flex flex-col rounded-lg border-2 border-dashed border-[#c9883d]/60 hover:border-[#e8a317] bg-[#101012] text-left overflow-hidden cursor-pointer transition-colors"
                      >
                        <div className="w-full aspect-[4/3] bg-[#09090b] flex flex-col items-center justify-center gap-1 p-2 text-center">
                          <ImagePlus
                            className="w-5 h-5 text-[#e8a317]"
                            aria-hidden="true"
                          />
                          <span className="text-[10px] font-bold text-[#e8a317]">
                            Insert image
                          </span>
                        </div>
                        <div className="p-1.5 space-y-0.5">
                          <p className="text-[10px] font-semibold text-[#f2efe8] leading-tight m-0">
                            Empty slot — add your photo
                          </p>
                          <span className="block text-[9px] text-[#a8a29a]">
                            Device upload · deskew &amp; calibrate ready
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div
                        className={`flex flex-col rounded-lg border overflow-hidden bg-[#101012] ${
                          stageBackdropMode === 'photo' &&
                          stageBackdropOrigin === 'device-upload' &&
                          stageBackdropUrl === deviceSlotBackdrop.url
                            ? 'border-[#e8a317] ring-1 ring-[#e8a317]'
                            : 'border-[#38bdf8]/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setStageBackdropUrl(deviceSlotBackdrop.url);
                            setStageBackdropLabel(deviceSlotBackdrop.fileName);
                            setStageBackdropMode('photo');
                            setStageBackdropOrigin('device-upload');
                            setCameraError('');
                            setStatus({
                              text: `Switched portal background to your inserted image "${deviceSlotBackdrop.fileName}".`,
                              kind: 'ok',
                            });
                          }}
                          className="group flex flex-col text-left cursor-pointer bg-transparent border-0 p-0"
                        >
                          <div className="relative w-full aspect-[4/3] bg-[#09090b] flex items-center justify-center p-1">
                            <img
                              src={deviceSlotBackdrop.url}
                              alt={`Inserted device photo: ${deviceSlotBackdrop.fileName}`}
                              className="max-w-full max-h-full w-auto h-auto object-contain"
                            />
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#0d1829]/90 border border-[#38bdf8]/50 text-[#7dd3fc] text-[9px] font-bold">
                              Insert Slot
                            </span>
                            {stageBackdropMode === 'photo' &&
                              stageBackdropOrigin === 'device-upload' &&
                              stageBackdropUrl === deviceSlotBackdrop.url && (
                                <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#e8a317] text-[#141210] text-[9px] font-bold">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                  Active
                                </span>
                              )}
                          </div>
                          <div className="px-1.5 pt-1.5">
                            <p className="text-[10px] font-semibold text-[#f2efe8] group-hover:text-[#e8a317] leading-tight m-0 truncate">
                              {deviceSlotBackdrop.fileName}
                            </p>
                          </div>
                        </button>
                        <div className="p-1.5 pt-1 flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setStageBackdropUrl(deviceSlotBackdrop.url);
                              setStageBackdropLabel(deviceSlotBackdrop.fileName);
                              setStageBackdropMode('photo');
                              setStageBackdropOrigin('device-upload');
                              setCameraError('');
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#c9883d] text-[#141210] text-[9px] font-bold cursor-pointer"
                          >
                            Use on Stage
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudioTab('deskew')}
                            className="px-1.5 py-0.5 rounded border border-[#38bdf8]/50 bg-[#0d1829] text-[#7dd3fc] text-[9px] font-semibold cursor-pointer"
                          >
                            Straighten
                          </button>
                          <button
                            type="button"
                            onClick={() => stagePhotoInputRef.current?.click()}
                            className="px-1.5 py-0.5 rounded border border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] text-[9px] cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeviceSlotBackdrop(null);
                              if (stageBackdropOrigin === 'device-upload') {
                                setStageBackdropUrl(null);
                                setStageBackdropLabel(null);
                                setStageBackdropMode('courtyard');
                                setStageBackdropOrigin('courtyard');
                              }
                            }}
                            className="px-1.5 py-0.5 rounded border border-[#4a2b2b] bg-[#1c1212] text-[#fca5a5] text-[9px] cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2 Optional Tech Renders (clearly labeled Design diagrams, not photos) */}
                  <div className="pt-2 border-t border-[#2a2a2e] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#a5b4fc]">
                        Optional Picks — Design Diagrams (not photos)
                      </span>
                      <span className="text-[9px] text-[#a8a29a]">
                        Technical diagrams only
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {portalOptionalDiagrams.map((diag) => {
                        const isActive =
                          stageBackdropMode === 'photo' && stageBackdropUrl === diag.url;
                        return (
                          <button
                            key={diag.id}
                            type="button"
                            onClick={() => selectPortfolioStageBackground(diag)}
                            className={`group flex flex-col rounded-lg border text-left overflow-hidden bg-[#101012] transition-colors cursor-pointer ${
                              isActive
                                ? 'border-[#818cf8] ring-1 ring-[#818cf8]'
                                : 'border-[#2a2a2e] hover:border-[#818cf8]/80'
                            }`}
                          >
                            <div className="relative w-full aspect-[4/3] bg-[#09090b] flex items-center justify-center p-1">
                              <img
                                src={diag.url}
                                alt={diag.alt}
                                loading="lazy"
                                className="max-w-full max-h-full w-auto h-auto object-contain"
                              />
                              <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#1e1b4b]/90 border border-[#818cf8]/60 text-[#c7d2fe] text-[9px] font-bold">
                                Design diagram
                              </span>
                              {isActive && (
                                <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#818cf8] text-[#09090b] text-[9px] font-bold">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="p-1.5 space-y-0.5">
                              <p className="text-[10px] font-semibold text-[#e0e7ff] group-hover:text-white leading-tight m-0">
                                Design diagram (not a photo) — {diag.pieceName}
                              </p>
                              <span className="block text-[9px] text-[#a8a29a]">
                                {diag.fileName}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[11px] text-[#cfc9bf] pt-1 border-t border-[#2a2a2e]">
                  <label className="flex flex-col gap-0.5">
                    <span>Ground Shadow ({Math.round(shadowOpacity * 100)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={0.8}
                      step={0.05}
                      value={shadowOpacity}
                      onChange={(e) => setShadowOpacity(+e.target.value)}
                      className="w-full accent-[#e8a317]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span>Horizon Tilt ({horizonTiltDeg}°)</span>
                    <input
                      type="range"
                      min={-20}
                      max={25}
                      step={1}
                      value={horizonTiltDeg}
                      onChange={(e) => setHorizonTiltDeg(+e.target.value)}
                      className="w-full accent-[#e8a317]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span>Left Pier Mask ({leftPierMaskPct}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={leftPierMaskPct}
                      onChange={(e) => setLeftPierMaskPct(+e.target.value)}
                      className="w-full accent-[#c9883d]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span>Right Pier Mask ({rightPierMaskPct}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={rightPierMaskPct}
                      onChange={(e) => setRightPierMaskPct(+e.target.value)}
                      className="w-full accent-[#c9883d]"
                    />
                  </label>
                  {(stageBackdropMode === 'photo' ||
                    stageBackdropMode === 'camera') && (
                    <label className="flex flex-col gap-0.5">
                      <span>Backdrop Dim ({stageBackdropDim}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={75}
                        step={5}
                        value={stageBackdropDim}
                        onChange={(e) => setStageBackdropDim(+e.target.value)}
                        className="w-full accent-[#38bdf8]"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-0.5">
                    <span>Lighting Environment</span>
                    <select
                      value={envPreset}
                      onChange={(e) =>
                        setEnvPreset(e.target.value as PortalEnvPreset)
                      }
                      className="px-2 py-1 rounded bg-[#101012] border border-[#2a2a2e] text-white text-[11px]"
                    >
                      <option value="courtyard">Courtyard Sunlight</option>
                      <option value="noon">Bright Noon</option>
                      <option value="golden">Golden Hour</option>
                      <option value="shop">Shop Fluorescent</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Art-Insert Panel (Plasma Cutout / Relief Plaque / Sign Face) */}
              <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-3.5 space-y-3">
                <input
                  ref={artPortalInputRef}
                  type="file"
                  onChange={handleArtPortalUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display uppercase tracking-[0.12em] text-xs text-[#e8a317] m-0">
                    Art-Insert Panel (Center Gate / Sign Plate)
                  </h4>
                  {artPortalEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setArtPortalEnabled(false);
                        setArtPortalImgUrl(null);
                        setArtPortalFileName(null);
                      }}
                      className="text-[11px] text-[#fca5a5] underline cursor-pointer bg-transparent border-0 p-0"
                    >
                      Clear insert
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => artPortalInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Upload Art
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortfolioModalTarget('sample-art')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#38bdf8]/50 bg-[#0d1829] text-[#7dd3fc] font-semibold text-xs cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Choose from my portfolio
                  </button>
                  <select
                    aria-label="Art insert fabrication mode"
                    value={artPortalMode}
                    onChange={(e) =>
                      setArtPortalMode(
                        e.target.value as 'plasma_cut' | 'relief' | 'decal',
                      )
                    }
                    className="px-2 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-white text-xs"
                  >
                    <option value="plasma_cut">See-Through Plasma Cutout</option>
                    <option value="relief">Raised 3D Metal Relief Plaque</option>
                    <option value="decal">Full-Color Sign / Infill Face</option>
                  </select>
                </div>

                {artPortalEnabled && artPortalImgUrl ? (
                  <div className="grid grid-cols-[74px_1fr] gap-2.5 items-start">
                    <div className="flex flex-col items-center gap-1">
                      <canvas
                        ref={artPreviewCanvasRef}
                        width={96}
                        height={96}
                        className="w-[74px] h-[74px] rounded border border-[#2a2a2e] bg-[#09090b]"
                      />
                      <span className="text-[10px] text-[#a8a29a] truncate max-w-[74px]">
                        {artPortalFileName || 'Insert'}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[11px] text-[#cfc9bf]">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-0.5">
                          <span>Cut Threshold ({artPortalThresh})</span>
                          <input
                            type="range"
                            min={40}
                            max={220}
                            step={2}
                            value={artPortalThresh}
                            onChange={(e) => setArtPortalThresh(+e.target.value)}
                            className="w-full accent-[#e8a317]"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span>Art Scale ({artPortalScale.toFixed(2)}×)</span>
                          <input
                            type="range"
                            min={0.4}
                            max={1.8}
                            step={0.05}
                            value={artPortalScale}
                            onChange={(e) => setArtPortalScale(+e.target.value)}
                            className="w-full accent-[#e8a317]"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span>Rotate ({artPortalRotDeg}°)</span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={5}
                            value={artPortalRotDeg}
                            onChange={(e) => setArtPortalRotDeg(+e.target.value)}
                            className="w-full accent-[#c9883d]"
                          />
                        </label>
                        <div className="flex items-end">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={artPortalInvert}
                              onChange={(e) => setArtPortalInvert(e.target.checked)}
                              className="w-3.5 h-3.5 accent-[#e8a317]"
                            />
                            <span>Invert light/dark</span>
                          </label>
                        </div>
                      </div>
                      <p className="text-[10px] m-0 text-[#a8a29a]">
                        Open void: {artPortalCutPercent}% ·{' '}
                        {artPortalThinWarn ? (
                          <span className="text-[#fcd34d] font-semibold">
                            Thin steel web detected — lower threshold or invert to keep bridge metal intact.
                          </span>
                        ) : (
                          'Plate bridge web looks solid.'
                        )}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#a8a29a] m-0">
                    Load any silhouette, ranch crest, or Ray portfolio piece directly into the center infill plate as a see-through plasma cutout, 3D relief plaque, or full-color sign face.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Export Section */}
          <div className="bg-[#141416] border border-[#2a2a2e] rounded-lg p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display uppercase tracking-[0.14em] text-xs text-[#c9883d] m-0">
                Export Your Design
              </h4>
              <span className="text-xs text-[#a8a29a]">
                Generated from current piece &amp; real dimensions
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadDxf}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#c9883d]/60 bg-[#1c1a16] text-left hover:border-[#e8a317] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#e8a317]">
                  <FileCode2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  DXF
                </span>
                <span className="text-[11px] text-[#cfc9bf] leading-tight">
                  for CNC plasma table
                </span>
              </button>

              <button
                type="button"
                disabled={webglFailed}
                onClick={handleDownloadStl}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#c9883d]/60 bg-[#1c1a16] text-left hover:border-[#e8a317] disabled:opacity-45 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#e8a317]">
                  <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
                  STL
                </span>
                <span className="text-[11px] text-[#cfc9bf] leading-tight">
                  3D model
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#c9883d]/60 bg-[#1c1a16] text-left hover:border-[#e8a317] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#e8a317]">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  PDF Cut Sheet
                </span>
                <span className="text-[11px] text-[#cfc9bf] leading-tight">
                  Dimensions &amp; BOM
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBlueprint}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#2a2a2e] bg-[#1c1c1f] text-left hover:border-[#e8a317] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f2efe8]">
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Blueprint PNG
                </span>
                <span className="text-[11px] text-[#a8a29a] leading-tight">
                  2D technical drawing
                </span>
              </button>

              <button
                type="button"
                disabled={webglFailed}
                onClick={handleCaptureStill}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#2a2a2e] bg-[#1c1c1f] text-left hover:border-[#e8a317] disabled:opacity-45 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f2efe8]">
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Still PNG
                </span>
                <span className="text-[11px] text-[#a8a29a] leading-tight">
                  Current 3D render
                </span>
              </button>

              <button
                type="button"
                disabled={recording || webglFailed}
                onClick={handleRecordTurntable}
                className="flex flex-col items-start gap-0.5 px-3 py-2.5 rounded-lg border border-[#2a2a2e] bg-[#1c1c1f] text-left hover:border-[#e8a317] disabled:opacity-45 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f2efe8]">
                  <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {recording ? 'Recording…' : 'Turntable Video'}
                </span>
                <span className="text-[11px] text-[#a8a29a] leading-tight">
                  8 sec 360&deg; rotation
                </span>
              </button>
            </div>

            {/* Send to Cut — Share a Link to This Cut File */}
            <div className="pt-3 border-t border-[#2a2a2e] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Link2
                    className="w-4 h-4 text-[#e8a317] shrink-0"
                    aria-hidden="true"
                  />
                  <h5 className="font-display uppercase tracking-[0.1em] text-xs text-[#e8a317] m-0">
                    Send to Cut — share a link to this cut file
                  </h5>
                </div>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="share-cut-fmt" className="text-[11px] text-[#a8a29a]">
                    Format:
                  </label>
                  <select
                    id="share-cut-fmt"
                    value={shareFormat}
                    onChange={(e) => {
                      const nextFmt = e.target.value as CutShareFormat;
                      setShareFormat(nextFmt);
                      if (shareUrl) void handleGenerateShareLink(nextFmt);
                    }}
                    className="px-2 py-1 rounded bg-[#101012] border border-[#2a2a2e] text-xs text-[#f2efe8]"
                  >
                    <option value="dxf">DXF (CNC plasma)</option>
                    <option value="stl">STL (3D mesh)</option>
                    <option value="pdf">PDF (Cut sheet)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleGenerateShareLink(shareFormat)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-xs cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Generate Cut Link
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#1c1c1f] hover:border-[#e8a317] text-xs font-semibold text-[#f2efe8] cursor-pointer"
                >
                  {shareCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#9ed69a]" aria-hidden="true" />
                      Copied link
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const url = shareUrl || (await handleGenerateShareLink(shareFormat));
                    const subject = encodeURIComponent(
                      `Ray's Ironworks Cut File (${PIECES[config.piece].label} - ${shareFormat.toUpperCase()})`,
                    );
                    const body = encodeURIComponent(
                      `Open this link to load the design and download the ${shareFormat.toUpperCase()} cut file:\n\n${url}\n\nSummary:\n${describeConfig(config)}`,
                    );
                    window.location.href = `mailto:?subject=${subject}&body=${body}`;
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2a2a2e] bg-[#1c1c1f] hover:border-[#e8a317] text-xs font-semibold text-[#f2efe8] cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  Share by Email
                </button>
              </div>

              {shareUrl && (
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Shareable cut file URL"
                  onFocus={(e) => e.target.select()}
                  className="w-full px-2.5 py-1.5 rounded bg-[#101012] border border-[#2a2a2e] text-[11px] font-mono text-[#cfc9bf]"
                />
              )}

              <p className="text-[11px] text-[#a8a29a] m-0">
                Runs cleanly without a file server: the link encodes your
                piece&apos;s dimensions, patterns, and vectors directly inside
                the URL so whoever opens it can generate and download the{' '}
                {shareFormat.toUpperCase()} file in one click.
              </p>
            </div>
          </div>

          {status.text && (
            <p
              role="status"
              className={`text-sm m-0 ${
                status.kind === 'ok'
                  ? 'text-[#9ed69a]'
                  : status.kind === 'warn'
                    ? 'text-[#e8c97a]'
                    : 'text-[#d8d2c8]'
              }`}
            >
              {status.text}
            </p>
          )}

          <p className="text-xs sm:text-sm text-[#a8a29a] m-0">
            This is a visualization of your configured piece — not a photograph
            of a finished piece. Ray builds the real thing to your exact
            measurements. The DXF exports real inches on a CUT layer for CNC
            plasma; the STL exports the 3D mesh; the 2D blueprint shows concept
            dimensions, material thicknesses, color legend, materials list, and
            isometric projection.
          </p>
        </div>

        {/* Right: Studio Controls Inspector (Collapses cleanly when menusHidden so viewport expands) */}
        <div
          className={`${
            menusHidden && is3DViewportActive ? 'hidden' : 'flex'
          } flex-col gap-5 bg-[#141416] border border-[#2a2a2e] rounded-lg p-4 sm:p-5`}
        >
          {/* 01. Material, Finish & Touch-to-Color */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display uppercase tracking-[0.12em] text-xs text-[#c9883d] m-0">
                01. Material, Finish &amp; Touch-to-Color
              </h4>
              <button
                type="button"
                onClick={() => setStudioTab('color')}
                className="text-xs text-[#e8a317] underline underline-offset-2 cursor-pointer bg-transparent border-0 p-0"
              >
                Open Full Color Studio
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cfg-material"
                  className="block text-xs text-[#a8a29a] mb-1"
                >
                  Material
                </label>
                <select
                  id="cfg-material"
                  value={config.material}
                  onChange={(e) => {
                    const nextMat = e.target.value as MaterialType;
                    setConfig((prev) => ({
                      ...prev,
                      material: nextMat,
                      finish:
                        nextMat === 'wrought'
                          ? prev.finish
                          : 'natural',
                    }));
                  }}
                  className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                >
                  {(Object.keys(MATERIALS) as MaterialType[]).map((key) => (
                    <option key={key} value={key}>
                      {MATERIALS[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cfg-finish"
                  className="block text-xs text-[#a8a29a] mb-1"
                >
                  Finish
                </label>
                <select
                  id="cfg-finish"
                  value={config.finish}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      finish: e.target.value as FinishType,
                      customColor: null,
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                >
                  {(Object.keys(FINISHES) as FinishType[]).map((key) => (
                    <option key={key} value={key}>
                      {FINISHES[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {config.material === 'other' && (
              <div>
                <label
                  htmlFor="cfg-custom-material"
                  className="block text-xs text-[#a8a29a] mb-1"
                >
                  Name your material (optional)
                </label>
                <input
                  id="cfg-custom-material"
                  type="text"
                  value={config.customMaterialName}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      customMaterialName: e.target.value,
                    }))
                  }
                  placeholder="e.g. reclaimed redwood, titanium, zinc sheet"
                  className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm placeholder:text-[#6f6b64]"
                />
              </div>
            )}

            {config.finish === 'powder-coat' && !config.customColor && (
              <div>
                <label
                  htmlFor="cfg-powder"
                  className="block text-xs text-[#a8a29a] mb-1.5"
                >
                  Powder-coat color
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(POWDERS) as PowderColorType[]).map((key) => {
                    const active = config.powder === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            powder: key,
                            customColor: null,
                          }))
                        }
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs text-left cursor-pointer ${
                          active
                            ? 'border-[#e8a317] bg-[#1e1e22] text-[#f2efe8]'
                            : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#c9883d]/60'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: POWDERS[key].swatch }}
                          aria-hidden="true"
                        />
                        {POWDERS[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Touch-to-Color & Color & Finish controls right inside Section 1 */}
            <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#e8a317]">
                  Touch-to-Color — tap a 3D part or choose an area
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetSelectedArea}
                    className="px-2 py-0.5 rounded border border-[#2a2a2e] bg-[#1c1c1f] text-[11px] text-[#e8a317] hover:border-[#e8a317] cursor-pointer"
                  >
                    Reset Area
                  </button>
                  <button
                    type="button"
                    disabled={!config.customColor && !hasAnyAreaColors}
                    onClick={handleResetAllColors}
                    className="px-2 py-0.5 rounded border border-[#2a2a2e] bg-[#1c1c1f] text-[11px] text-[#cfc9bf] hover:border-[#e8a317] disabled:opacity-45 cursor-pointer"
                  >
                    Reset All Colors
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedColorTarget('whole')}
                  className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                    selectedColorTarget === 'whole'
                      ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                      : 'border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf]'
                  }`}
                >
                  Whole Piece
                </button>
                {PART_AREAS.map((area) => {
                  const areaHex = config.areaColors[area];
                  const active = selectedColorTarget === area;
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setSelectedColorTarget(area)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer ${
                        active
                          ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                          : 'border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf]'
                      }`}
                    >
                      {areaHex && (
                        <span
                          className="w-2 h-2 rounded-full border border-white/30"
                          style={{ backgroundColor: areaHex }}
                          aria-hidden="true"
                        />
                      )}
                      {PART_AREA_LABELS[area]}
                    </button>
                  );
                })}
              </div>

              {/* Compact Gradient Strip */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#a8a29a] mb-1">
                  <span>
                    Coloring:{' '}
                    <strong className="text-[#f2efe8]">
                      {selectedColorTarget === 'whole'
                        ? 'Whole Piece'
                        : PART_AREA_LABELS[selectedColorTarget]}
                    </strong>
                  </span>
                  <span className="font-mono text-[#e8a317]">
                    {activeTargetHex.toUpperCase()}
                  </span>
                </div>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Touch-to-color gradient scale"
                  aria-valuetext={activeTargetHex}
                  onClick={handleGradientScaleClick}
                  onMouseMove={(e) => {
                    if (e.buttons === 1) handleGradientScaleClick(e);
                  }}
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(255,255,255,0.45), rgba(0,0,0,0.45)), linear-gradient(to right, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #5856d6, #af52de, #ff2d55, #ff3b30)',
                  }}
                  className="w-full h-11 rounded border border-[#2a2a2e] cursor-crosshair"
                />
              </div>

              {/* Compact Square Swatch Selector */}
              <div className="grid grid-cols-8 gap-1.5">
                {CUSTOM_COLOR_SWATCHES.map((sw) => {
                  const active =
                    activeTargetHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={`${sw.label} (${sw.hex})`}
                      onClick={() => applyColorHex(sw.hex)}
                      className={`h-6 rounded-sm border cursor-pointer transition-transform ${
                        active
                          ? 'border-[#e8a317] scale-105 ring-1 ring-[#e8a317]'
                          : 'border-white/20 hover:border-[#e8a317]'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                      aria-label={`${sw.label} swatch`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* 02. Dimensions & Frame */}
          <div className="pt-4 border-t border-[#2a2a2e] space-y-3.5">
            <div className="flex items-center justify-between">
              <h4 className="font-display uppercase tracking-[0.12em] text-xs text-[#c9883d] m-0">
                02. Dimensions &amp; Frame
              </h4>
              <button
                type="button"
                onClick={() => handlePieceChange(config.piece)}
                className="inline-flex items-center gap-1 text-xs text-[#a8a29a] hover:text-[#e8a317] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset to standard
              </button>
            </div>
            <p className="text-[11px] text-[#a8a29a] m-0">
              Sliders and steppers rebuild the 3D view, blueprint, and cut
              list live — every value flows into the exports and the quote.
            </p>

            {/* Size Mode Selector: Standard | Custom | Artistic */}
            <div>
              <span className="block text-xs text-[#a8a29a] mb-1.5">
                Size Options
              </span>
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#101012] border border-[#2a2a2e]"
                role="radiogroup"
                aria-label="Size options"
              >
                {SIZE_MODES.map((m) => {
                  const active = config.sizeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, sizeMode: m.id }))
                      }
                      className={`py-1.5 px-2 rounded text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#c9883d] text-[#141210]'
                          : 'text-[#cfc9bf] hover:text-[#f2efe8]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Standard Presets */}
              {config.sizeMode === 'standard' && (
                <div className="grid grid-cols-2 gap-1.5 mt-2">
                  {pieceSpec.standardSizes.map((preset) => {
                    const active =
                      Math.abs(config.width - preset.width) < 0.01 &&
                      Math.abs(config.height - preset.height) < 0.01 &&
                      (preset.depth === undefined ||
                        Math.abs(config.depth - preset.depth) < 0.01);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            width: preset.width,
                            height: preset.height,
                            depth: preset.depth ?? prev.depth,
                          }))
                        }
                        className={`px-2 py-1.5 rounded border text-[11px] text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                            : 'border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#c9883d]/60'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Custom or Artistic Exact Numeric Inputs (allows beyond slider bounds) */}
              {(config.sizeMode === 'custom' ||
                config.sizeMode === 'artistic') && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-[#101012] border border-[#2a2a2e] space-y-2">
                  <p className="text-[11px] text-[#cfc9bf] m-0">
                    {config.sizeMode === 'artistic'
                      ? 'Artistic mode unlocks freeform proportions — enter any sculptural feet values.'
                      : 'Custom mode — enter exact measurements in feet (even beyond standard slider limits).'}
                  </p>
                  <div
                    className={`grid gap-2 ${
                      pieceSpec.depth ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    <label className="text-[11px] text-[#a8a29a] flex flex-col gap-1">
                      {pieceSpec.widthLabel} (ft)
                      <input
                        type="number"
                        min={0.5}
                        max={200}
                        step={0.25}
                        value={config.width}
                        onChange={(e) =>
                          updateDimensionValue('width', e.target.value)
                        }
                        className="px-2 py-1.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#f2efe8] text-xs"
                      />
                    </label>
                    <label className="text-[11px] text-[#a8a29a] flex flex-col gap-1">
                      {pieceSpec.heightLabel} (ft)
                      <input
                        type="number"
                        min={0.5}
                        max={200}
                        step={0.25}
                        value={config.height}
                        onChange={(e) =>
                          updateDimensionValue('height', e.target.value)
                        }
                        className="px-2 py-1.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#f2efe8] text-xs"
                      />
                    </label>
                    {pieceSpec.depth && (
                      <label className="text-[11px] text-[#a8a29a] flex flex-col gap-1">
                        {pieceSpec.depthLabel || 'Depth'} (ft)
                        <input
                          type="number"
                          min={0.5}
                          max={200}
                          step={0.25}
                          value={config.depth}
                          onChange={(e) =>
                            updateDimensionValue('depth', e.target.value)
                          }
                          className="px-2 py-1.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#f2efe8] text-xs"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <label htmlFor="cfg-width" className="text-[#cfc9bf]">
                  {pieceSpec.widthLabel}
                </label>
                <span className="text-[#e8a317] font-semibold tabular-nums">
                  {formatFeetInches(config.width)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StepperButton label="Decrease width" symbol="−" onStep={() => stepDimension('width', -1)} />
                <input
                  id="cfg-width"
                  type="range"
                  min={pieceSpec.widthMin}
                  max={
                    config.sizeMode === 'standard'
                      ? pieceSpec.widthMax
                      : Math.max(pieceSpec.widthMax, config.width)
                  }
                  step={pieceSpec.widthStep}
                  value={config.width}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, width: +e.target.value }))
                  }
                  className="flex-1 min-w-0 accent-[#c9883d]"
                />
                <StepperButton label="Increase width" symbol="+" onStep={() => stepDimension('width', 1)} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <label htmlFor="cfg-height" className="text-[#cfc9bf]">
                  {pieceSpec.heightLabel}
                </label>
                <span className="text-[#e8a317] font-semibold tabular-nums">
                  {formatFeetInches(config.height)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StepperButton label="Decrease height" symbol="−" onStep={() => stepDimension('height', -1)} />
                <input
                  id="cfg-height"
                  type="range"
                  min={pieceSpec.heightMin}
                  max={
                    config.sizeMode === 'standard'
                      ? pieceSpec.heightMax
                      : Math.max(pieceSpec.heightMax, config.height)
                  }
                  step={pieceSpec.heightStep}
                  value={config.height}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, height: +e.target.value }))
                  }
                  className="flex-1 min-w-0 accent-[#c9883d]"
                />
                <StepperButton label="Increase height" symbol="+" onStep={() => stepDimension('height', 1)} />
              </div>
            </div>

            {pieceSpec.depth && (
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <label htmlFor="cfg-depth" className="text-[#cfc9bf]">
                    {pieceSpec.depthLabel || 'Depth'}
                  </label>
                  <span className="text-[#e8a317] font-semibold tabular-nums">
                    {formatFeetInches(config.depth)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StepperButton label="Decrease depth" symbol="−" onStep={() => stepDimension('depth', -1)} />
                  <input
                    id="cfg-depth"
                    type="range"
                    min={pieceSpec.depthMin}
                    max={
                      config.sizeMode === 'standard'
                        ? pieceSpec.depthMax
                        : Math.max(pieceSpec.depthMax || 6, config.depth)
                    }
                    step={pieceSpec.depthStep}
                    value={config.depth}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, depth: +e.target.value }))
                    }
                    className="flex-1 min-w-0 accent-[#c9883d]"
                  />
                  <StepperButton label="Increase depth" symbol="+" onStep={() => stepDimension('depth', 1)} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="cfg-style"
                  className="block text-xs text-[#a8a29a] mb-1"
                >
                  Style
                </label>
                <select
                  id="cfg-style"
                  value={config.style}
                  onChange={(e) => {
                    const nextStyle = e.target.value;
                    setConfig((prev) => ({
                      ...prev,
                      style: nextStyle,
                      infillPattern:
                        isGateOrRailing && nextStyle === 'solid'
                          ? 'solid-panel'
                          : isGateOrRailing && nextStyle === 'horizontal'
                            ? 'horizontal-bars'
                            : isGateOrRailing && nextStyle === 'scroll'
                              ? 'scroll-panel'
                              : isGateOrRailing &&
                                  nextStyle === 'vertical' &&
                                  (prev.infillPattern === 'solid-panel' ||
                                    prev.infillPattern === 'horizontal-bars' ||
                                    prev.infillPattern === 'scroll-panel')
                                ? 'vertical-pickets'
                                : prev.infillPattern,
                    }));
                  }}
                  className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                >
                  {pieceSpec.styles.map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {pieceSpec.leaves && (
                <div>
                  <label
                    htmlFor="cfg-leaves"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Leaves
                  </label>
                  <select
                    id="cfg-leaves"
                    value={config.leaves}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        leaves: e.target.value as LeavesType,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                  >
                    <option value="single">Single leaf</option>
                    <option value="double">Double leaves</option>
                  </select>
                </div>
              )}

              {pieceSpec.topRail && (
                <div>
                  <label
                    htmlFor="cfg-toprail"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Top rail profile
                  </label>
                  <select
                    id="cfg-toprail"
                    value={config.topRail}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        topRail: e.target.value as TopRailType,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                  >
                    <option value="flat">Flat bar</option>
                    <option value="round">Round tube</option>
                    <option value="cap">Wide cap</option>
                  </select>
                </div>
              )}

              {pieceSpec.post && (
                <div>
                  <label
                    htmlFor="cfg-post"
                    className="block text-xs text-[#a8a29a] mb-1"
                  >
                    Post style
                  </label>
                  <select
                    id="cfg-post"
                    value={config.postStyle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        postStyle: e.target.value as PostStyleType,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                  >
                    {POST_STYLES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {config.postStyle === 'custom' && (
                    <input
                      id="cfg-custom-post"
                      type="text"
                      value={config.customPostName}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          customPostName: e.target.value,
                        }))
                      }
                      placeholder="Describe custom post (e.g. 4x4 fluted pilaster)"
                      className="mt-1.5 w-full px-2.5 py-1.5 rounded bg-[#101012] text-[#f2efe8] border border-[#c9883d]/60 text-xs"
                    />
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="cfg-finial"
                  className="block text-xs text-[#a8a29a] mb-1"
                >
                  Finials &amp; Post Caps (on posts)
                </label>
                <select
                  id="cfg-finial"
                  value={config.finial}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      finial: e.target.value as FinialType,
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-md bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-sm"
                >
                  <optgroup label="Classic Finials">
                    {POST_CAPS_FINIALS.filter(
                      (f) => f.catalog === 'Standard',
                    ).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="King Architectural Post Caps">
                    {POST_CAPS_FINIALS.filter(
                      (f) => f.catalog === 'King Architectural',
                    ).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {pieceSpec.postSpacing && (
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <label htmlFor="cfg-postspacing" className="text-[#cfc9bf]">
                    Post spacing
                  </label>
                  <span className="text-[#e8a317] font-semibold tabular-nums">
                    {config.postSpacing} ft
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StepperButton label="Decrease post spacing" symbol="−" onStep={() => stepSpacing('postSpacing', -1)} />
                  <input
                    id="cfg-postspacing"
                    type="range"
                    min={4}
                    max={8}
                    step={0.5}
                    value={config.postSpacing}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        postSpacing: +e.target.value,
                      }))
                    }
                    className="flex-1 min-w-0 accent-[#c9883d]"
                  />
                  <StepperButton label="Increase post spacing" symbol="+" onStep={() => stepSpacing('postSpacing', 1)} />
                </div>
              </div>
            )}

            {pieceSpec.picketSpacing && config.style !== 'solid' && (
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <label htmlFor="cfg-picketspacing" className="text-[#cfc9bf]">
                    Picket spacing
                  </label>
                  <span className="text-[#e8a317] font-semibold tabular-nums">
                    {config.picketSpacing} in
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StepperButton label="Decrease picket spacing" symbol="−" onStep={() => stepSpacing('picketSpacing', -1)} />
                  <input
                    id="cfg-picketspacing"
                    type="range"
                    min={3}
                    max={6}
                    step={0.5}
                    value={config.picketSpacing}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        picketSpacing: +e.target.value,
                      }))
                    }
                    className="flex-1 min-w-0 accent-[#c9883d]"
                  />
                  <StepperButton label="Increase picket spacing" symbol="+" onStep={() => stepSpacing('picketSpacing', 1)} />
                </div>
              </div>
            )}

            {/* Scrollwork, Infill, Picket Size & Design + King/IMS Leaf Section */}
            {isGateOrRailing && (
              <div className="pt-3 border-t border-[#2a2a2e]/70 space-y-3">
                <span className="block font-display uppercase tracking-[0.1em] text-[11px] text-[#c9883d]">
                  Infill, Scrollwork, Picket &amp; Leaf Design
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="cfg-scroll-style"
                      className="block text-[11px] text-[#a8a29a] mb-1"
                    >
                      Scrollwork
                    </label>
                    <select
                      id="cfg-scroll-style"
                      value={config.scrollStyle}
                      onChange={(e) =>
                        handleScrollStyleChange(e.target.value as ScrollStyleType)
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                    >
                      {SCROLL_STYLES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-infill-pattern"
                      className="block text-[11px] text-[#a8a29a] mb-1"
                    >
                      Infill pattern (King / Coast / PDM)
                    </label>
                    <select
                      id="cfg-infill-pattern"
                      value={config.infillPattern}
                      onChange={(e) =>
                        handleInfillPatternChange(
                          e.target.value as InfillPatternType,
                        )
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                    >
                      {INFILL_PATTERNS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-picket-size"
                      className="block text-[11px] text-[#a8a29a] mb-1"
                    >
                      Picket size
                    </label>
                    <select
                      id="cfg-picket-size"
                      value={config.picketSize}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          picketSize: e.target.value as PicketSizeId,
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                    >
                      {PICKET_SIZES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-picket-style"
                      className="block text-[11px] text-[#a8a29a] mb-1"
                    >
                      Picket design
                    </label>
                    <select
                      id="cfg-picket-style"
                      value={config.picketStyle}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          picketStyle: e.target.value as PicketStyleType,
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#101012] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                    >
                      {PICKET_FORM_STYLES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Multi-select Leaf Section (King Architectural & IMS) */}
                <div className="bg-[#101012] border border-[#2a2a2e] rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#e8a317] uppercase tracking-[0.06em]">
                      Leaf Section (King &amp; IMS — Multi-Select)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#18181b] border border-[#2a2a2e] text-[#e8c97a]">
                        {config.selectedLeaves.length} selected
                      </span>
                      {config.selectedLeaves.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearCatalogLeaves}
                          className="text-[10px] px-1.5 py-0.5 rounded border border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] hover:text-[#e8a317] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    <div>
                      <div className="text-[10px] font-semibold text-[#c9883d] uppercase tracking-[0.05em] mb-1">
                        King Architectural Ornamental Steels
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {kingLeaves.map((leaf) => {
                          const checked = config.selectedLeaves.includes(
                            leaf.id,
                          );
                          return (
                            <label
                              key={leaf.id}
                              className={`flex items-start gap-2 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                                checked
                                  ? 'border-[#e8a317]/70 bg-[#242018] text-[#f2efe8]'
                                  : 'border-[#2a2a2e]/70 bg-[#151518] text-[#cfc9bf]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  handleToggleCatalogLeaf(leaf.id)
                                }
                                className="w-3.5 h-3.5 mt-0.5 accent-[#c9883d]"
                              />
                              <span className="leading-tight">
                                <span className="block font-medium">
                                  {leaf.label}
                                </span>
                                <span className="block text-[10px] text-[#a8a29a]">
                                  {leaf.spec}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold text-[#c9883d] uppercase tracking-[0.05em] mb-1">
                        IMS (Industrial Metal Supply)
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {imsLeaves.map((leaf) => {
                          const checked = config.selectedLeaves.includes(
                            leaf.id,
                          );
                          return (
                            <label
                              key={leaf.id}
                              className={`flex items-start gap-2 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                                checked
                                  ? 'border-[#e8a317]/70 bg-[#242018] text-[#f2efe8]'
                                  : 'border-[#2a2a2e]/70 bg-[#151518] text-[#cfc9bf]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  handleToggleCatalogLeaf(leaf.id)
                                }
                                className="w-3.5 h-3.5 mt-0.5 accent-[#c9883d]"
                              />
                              <span className="leading-tight">
                                <span className="block font-medium">
                                  {leaf.label}
                                </span>
                                <span className="block text-[10px] text-[#a8a29a]">
                                  {leaf.spec}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Industry Standard Sizes & Distribution System Selector */}
            <div className="pt-3 border-t border-[#2a2a2e]/70 space-y-2.5 bg-[#101012] border border-[#2a2a2e] rounded-lg p-3">
              <div>
                <label
                  htmlFor="cfg-supplier"
                  className="block font-display uppercase tracking-[0.1em] text-[11px] text-[#c9883d] mb-1"
                >
                  Distribution System / Metal Supplier Sizes
                </label>
                <select
                  id="cfg-supplier"
                  value={config.supplier}
                  onChange={(e) =>
                    handleSupplierChange(e.target.value as SupplierId)
                  }
                  className="w-full px-2.5 py-2 rounded-md bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs sm:text-sm"
                >
                  {SUPPLIER_ORDER.map((sid) => (
                    <option key={sid} value={sid}>
                      {SUPPLIER_CATALOGS[sid].name} ({SUPPLIER_CATALOGS[sid].domain})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#a8a29a] m-0 mt-1 leading-snug">
                  {activeSupplierSpecs.catalog.catalogNote}
                </p>
              </div>

              <div className="space-y-2">
                <div>
                  <label
                    htmlFor="cfg-sup-picket"
                    className="block text-[11px] text-[#a8a29a] mb-0.5"
                  >
                    Standard picket / tube size
                  </label>
                  <select
                    id="cfg-sup-picket"
                    value={activeSupplierSpecs.picketOpt.id}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        supplierPicketId: e.target.value,
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                  >
                    {activeSupplierSpecs.catalog.pickets.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cfg-sup-bar"
                    className="block text-[11px] text-[#a8a29a] mb-0.5"
                  >
                    Standard horizontal rail / bar size
                  </label>
                  <select
                    id="cfg-sup-bar"
                    value={activeSupplierSpecs.barOpt.id}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        supplierBarId: e.target.value,
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                  >
                    {activeSupplierSpecs.catalog.bars.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cfg-sup-panel"
                    className="block text-[11px] text-[#a8a29a] mb-0.5"
                  >
                    Standard panel / sheet / grating
                  </label>
                  <select
                    id="cfg-sup-panel"
                    value={activeSupplierSpecs.panelOpt.id}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        supplierPanelId: e.target.value,
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded bg-[#18181b] text-[#f2efe8] border border-[#2a2a2e] text-xs"
                  >
                    {activeSupplierSpecs.catalog.panels.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Quick shortcut pointing to the dedicated Sign Lettering tab */}
            <div className="pt-2 border-t border-[#2a2a2e] flex items-center justify-between gap-2">
              <span className="text-xs text-[#cfc9bf]">
                Sign wording, Google fonts &amp; free-draw pad live in{' '}
                <strong className="text-[#e8a317]">Sign Lettering</strong>
              </span>
              <button
                type="button"
                onClick={() => setStudioTab('sign')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1c1a16] border border-[#c9883d]/70 text-xs font-semibold text-[#e8a317] hover:border-[#e8a317] cursor-pointer whitespace-nowrap"
              >
                <Type className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Lettering
              </button>
            </div>
          </div>

          {/* 03. Decorative Ironwork */}
          <div className="pt-4 border-t border-[#2a2a2e] space-y-3">
            <h4 className="font-display uppercase tracking-[0.12em] text-xs text-[#c9883d] m-0">
              03. Decorative Ironwork
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm text-[#d5cfc5]">
              {DECOR_ITEMS.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={config.decor[key]}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        decor: { ...prev.decor, [key]: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#c9883d]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Section 3 Photo / Drawing / Universal File Upload */}
            <div className="pt-2.5 border-t border-[#2a2a2e]/70">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="sec3-photo-drawing-upload"
                  className="text-xs font-semibold text-[#e8a317]"
                >
                  Upload a photo or a drawing (JPG, PNG, PDF, DXF, SVG)
                </label>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#1c1a16] border border-[#c9883d]/40 text-[#e8c97a]">
                  All file types accepted
                </span>
              </div>
              <input
                ref={section3UploadRef}
                id="sec3-photo-drawing-upload"
                type="file"
                onChange={handleStudioFileUpload}
                className="block w-full text-xs text-[#cfc9bf] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#c9883d]/70 file:bg-[#1c1a16] file:text-[#e8a317] file:text-xs file:font-semibold file:cursor-pointer cursor-pointer"
              />
              <p className="text-[11px] text-[#a8a29a] mt-1 mb-0">
                Photos generate a browser 3D relief &amp; cut outline; SVG/DXF
                drawings feed into the cut pattern; STL/OBJ/GLB/GLTF/PLY/3MF/FBX
                load in 3D; other files are stored as a downloadable reference.
              </p>
            </div>
          </div>

          {/* Primary Quote Transfer CTA */}
          <div className="pt-3 border-t border-[#2a2a2e]">
            <button
              type="button"
              onClick={() => {
                if (!config.hasPiece && !uploadedPhoto && !config.sampleArt) {
                  setStatus({
                    text: 'No piece configured yet. Select a piece type (Gate, Railing, etc.), click "Load sample gate", or upload a fabrication file first to include it in your quote.',
                    kind: 'warn',
                  });
                  return;
                }
                onUseInQuote({
                  quoteType:
                    uploadedPhoto || (config.sampleArt && !config.hasPiece)
                      ? 'Custom Metalwork'
                      : pieceSpec.qType,
                  size: uploadedPhoto
                    ? 'From uploaded photo'
                    : config.sampleArt && !config.hasPiece
                      ? 'From uploaded file'
                      : dimsText(config),
                  descriptionLine:
                    (uploadedPhoto
                      ? `Configured from uploaded photo (${uploadedPhoto.fileName}): 3D relief model interpretation.`
                      : `Configured in the 3D studio: ${describeConfig(config)}.`) +
                    (config.sampleArt
                      ? ` Fabrication file: ${config.sampleArt.fileName} (${(config.sampleArt.fileExt ?? '').toUpperCase()}) — ${
                          fabIntent === 'print'
                            ? '3D print it'
                            : fabIntent === 'cut'
                              ? 'cut from file'
                              : 'reference for Ray'
                        }.`
                      : ''),
                });
              }}
              className="w-full py-3 px-4 rounded-lg bg-[#c9883d] hover:bg-[#e8a317] text-[#141210] font-bold text-base transition-colors cursor-pointer"
            >
              Use This in My Quote
            </button>
          </div>
        </div>
      </div>
      {/* Isometric View / Print Modal */}
      <IsometricDrawingModal
        isOpen={showStudioIsoModal}
        onClose={() => setShowStudioIsoModal(false)}
        config={config}
        plasmaProps={
          studioIsoModalTarget === 'plasma' || (!config.hasPiece && plasmaCutEnabled)
            ? {
                plateWidthIn: plasmaPlateWIn,
                plateHeightIn: plasmaPlateHIn,
                plateThicknessIn: plasmaPlateThicknessIn,
                plateShape: plasmaPlateShape,
                plateShapeParams: plasmaPlateShapeParams,
                plasmaAnalysis,
              }
            : null
        }
        title={
          studioIsoModalTarget === 'plasma' || (!config.hasPiece && plasmaCutEnabled)
            ? `CNC Plasma Cut Plate (${plasmaPlateShape})`
            : `3D Studio — ${PIECES[config.piece].label}`
        }
      />

      {/* Unified Portfolio Picker Modal (Ray's Artist Portfolio · 2026) */}
      <PortfolioPickerModal
        open={portfolioModalTarget !== null}
        target={portfolioModalTarget ?? 'relief'}
        busyId={portfolioBusyId}
        activeUrl={
          portfolioModalTarget === 'stage-backdrop' ? stageBackdropUrl : null
        }
        onClose={() => {
          if (!portfolioBusyId) setPortfolioModalTarget(null);
        }}
        onSelect={(entry) => void handleSelectPortfolioEntry(entry)}
      />
    </div>
  );
}
