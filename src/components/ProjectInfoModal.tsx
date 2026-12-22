import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  ExternalLink,
  GitBranch,
  Layers3,
  Maximize2,
  Settings2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface ProjectInfoModalProps {
  open: boolean;
  onClose: () => void;
}

interface DiagramItem {
  id: string;
  title: string;
  description: string;
  src: string | null;
  width: number;
  height: number;
}

const DIAGRAMS: DiagramItem[] = [
  {
    id: 'architecture',
    title: 'نمودار معماری نرم‌افزار',
    description: 'ارتباط نقطه ورود برنامه، کامپوننت‌ها، ورودی اندازه‌گیری و موتور هندسه.',
    src: '/diagrams/hoseinshooshi-forte-diagram.png',
    width: 1800,
    height: 1256,
  },
  {
    id: 'workflow',
    title: 'نمودار جریان طراحی ارتز',
    description: 'مسیر ورود پارامترها تا محاسبه هندسه، پیش‌نمایش، تحلیل و خروجی فایل‌ها.',
    src: '/diagrams/orthosis-design-workflow-1.png',
    width: 1800,
    height: 1256,
  },
  {
    id: 'modules',
    title: 'نمودار ساختار فایل‌ها و ماژول‌ها',
    description: 'ساختار واقعی پوشه‌های src و public و وابستگی اجزای اصلی پروژه.',
    src: '/diagrams/file-module-structure.png',
    width: 1800,
    height: 1256,
  },
];

const modalCss = "\n.project-info-backdrop{position:fixed;inset:0;z-index:5000;background:rgba(13,25,22,.68);backdrop-filter:blur(5px);display:grid;place-items:center;padding:18px}\n.project-info-dialog{width:min(1040px,100%);max-height:min(92vh,980px);display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:#F2F4F1;color:#1B2B29;border:1px solid #87958f;box-shadow:0 28px 90px rgba(0,0,0,.32);overflow:hidden;direction:rtl;font-family:\"Vazirmatn\",\"IRANSans\",\"Segoe UI\",Tahoma,sans-serif}\n.project-info-header{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:17px 22px;background:#fff;border-bottom:1px solid #C5D0CB}\n.fp .project-info-dialog header.project-info-header{display:flex;align-items:center;flex-wrap:nowrap;padding:17px 22px;border-bottom:1px solid #C5D0CB}\n.project-info-heading{display:flex;align-items:center;gap:13px;min-width:0}\n.project-info-emblem{width:44px;height:44px;display:grid;place-items:center;flex-shrink:0;background:#1B2B29;color:#F2F4F1;font-weight:800;font-size:19px;border-radius:4px;letter-spacing:-1px}\n.project-info-header h2{font-family:\"Palatino Linotype\",Georgia,serif;font-size:21px;font-weight:700;line-height:1.35;margin:0}\n.project-info-subtitle{margin:3px 0 0;color:#5C6F6B;font-size:12px;direction:ltr;text-align:right;letter-spacing:.08em}\n.project-info-close{width:36px;height:36px;display:grid;place-items:center;border:1px solid #C5D0CB;background:#fff;color:#1B2B29;cursor:pointer;flex-shrink:0}\n.project-info-close:hover{background:#E3E9E5}\n.project-info-body{overflow:auto;padding:20px 22px 24px}\n.project-info-hero{display:grid;grid-template-columns:1.2fr .8fr;gap:18px;align-items:stretch;margin-bottom:20px}\n.project-info-hero-copy{padding:21px;background:#1B2B29;color:#F2F4F1;min-height:180px;display:flex;flex-direction:column;justify-content:center}\n.project-info-kicker{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#A6E3C3;margin-bottom:9px;direction:ltr;text-align:right}\n.project-info-hero-copy h3{font-size:22px;line-height:1.55;margin:0 0 9px;font-weight:700}\n.project-info-hero-copy p{font-size:13px;line-height:1.9;color:#D2DDD7;margin:0;max-width:680px}\n.project-info-stamp{display:grid;grid-template-columns:1fr 1fr;gap:8px}\n.project-info-stamp-card{background:#fff;border:1px solid #C5D0CB;padding:13px;display:flex;flex-direction:column;justify-content:center;min-height:82px}\n.project-info-stamp-card span{font-size:11px;color:#5C6F6B;margin-bottom:5px}\n.project-info-stamp-card strong{font-size:14px;line-height:1.6}\n.project-info-section{margin-top:19px}\n.project-info-section-head{display:flex;align-items:center;gap:9px;margin:0 0 11px;padding-bottom:8px;border-bottom:1px solid #C5D0CB}\n.project-info-section-head svg{color:#2E9A67;flex-shrink:0}\n.project-info-section-head h3{font-size:15px;margin:0;font-weight:750}\n.project-info-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}\n.project-info-card{background:#fff;border:1px solid #C5D0CB;padding:13px;min-width:0}\n.project-info-card h4{font-size:13px;margin:0 0 6px;font-weight:750}\n.project-info-card p{font-size:12px;color:#5C6F6B;line-height:1.8;margin:0}\n.project-info-tags{display:flex;flex-wrap:wrap;gap:7px}\n.project-info-tag{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;background:#fff;border:1px solid #C5D0CB;color:#1B2B29;font-size:12px;direction:ltr}\n.project-info-tag b{font-size:10px;color:#2E9A67}\n.project-info-note{margin-top:11px;padding:10px 12px;border-right:3px solid #6A4FB8;background:#F7F5FC;color:#51446f;font-size:12px;line-height:1.8}\n.project-diagram-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}\n.project-diagram-card{border:1px solid #C5D0CB;background:#fff;padding:0;text-align:right;color:#1B2B29;cursor:pointer;overflow:hidden;min-width:0}\n.project-diagram-card:hover{border-color:#2E9A67;box-shadow:0 4px 16px rgba(27,43,41,.09)}\n.project-diagram-thumb{position:relative;display:grid;place-items:center;aspect-ratio:16/10;overflow:hidden;background-color:#E9EFEB;background-image:linear-gradient(rgba(27,43,41,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(27,43,41,.07) 1px,transparent 1px);background-size:22px 22px}\n.project-diagram-thumb img{display:block;width:100%;height:100%;object-fit:contain;padding:7px}\n.project-diagram-thumb-inner{width:75%;height:68%;border:1px dashed #82948c;background:rgba(255,255,255,.62);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:7px;color:#5C6F6B}\n.project-diagram-thumb-inner svg{color:#2E9A67}\n.project-diagram-thumb-inner strong{font-size:11px}\n.project-diagram-thumb-inner span{font-size:9px;direction:ltr;letter-spacing:.08em}\n.project-diagram-zoom{position:absolute;left:8px;bottom:8px;background:#1B2B29;color:#fff;padding:5px 7px;font-size:10px;display:flex;align-items:center;gap:5px}\n.project-diagram-meta{padding:11px 12px}\n.project-diagram-meta strong{display:block;font-size:12.5px;margin-bottom:4px}\n.project-diagram-meta span{display:block;font-size:11px;line-height:1.7;color:#5C6F6B}\n.project-source-footer{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 20px;background:#fff;border-top:1px solid #C5D0CB}\n.project-source-copy{min-width:0}\n.project-source-copy strong{display:block;font-size:13px}\n.project-source-copy span{font-size:11px;color:#5C6F6B;direction:ltr;display:block;text-align:right;margin-top:3px}\n.project-source-actions{display:flex;gap:8px;flex-shrink:0}\n.project-source-link{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:8px 11px;border:1px solid #1B2B29;background:#1B2B29;color:#F2F4F1;text-decoration:none;font-size:12px;white-space:nowrap}\n.project-source-link.secondary{background:#fff;color:#1B2B29}\n.project-source-link:hover{background:#2E9A67;border-color:#2E9A67;color:#fff}\n.project-viewer-backdrop{position:fixed;inset:0;z-index:6000;background:#101916;color:#fff;display:grid;grid-template-rows:auto minmax(0,1fr);direction:rtl}\n.project-viewer-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 14px;background:#18231f;border-bottom:1px solid #42534b;min-height:54px}\n.project-viewer-title{min-width:0}\n.project-viewer-title strong{display:block;font-size:13px}\n.project-viewer-title span{display:block;font-size:10px;color:#b9c9c1;margin-top:2px}\n.project-viewer-actions{display:flex;align-items:center;gap:6px;flex-shrink:0}\n.project-viewer-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:34px;height:34px;padding:0 9px;border:1px solid #52645b;background:#202e28;color:#fff;cursor:pointer;font-size:12px}\n.project-viewer-btn:hover{background:#2E9A67;border-color:#2E9A67}\n.project-viewer-stage{position:relative;overflow:hidden;touch-action:none;cursor:grab;background-color:#26332e;background-image:radial-gradient(rgba(255,255,255,.10) .7px,transparent .7px);background-size:18px 18px;user-select:none}\n.project-viewer-stage.dragging{cursor:grabbing}\n.project-viewer-sheet{position:absolute;left:50%;top:50%;width:1800px;height:1100px;transform-origin:center center;background:#F8FAF8;color:#1B2B29;box-shadow:0 12px 60px rgba(0,0,0,.45);padding:56px;display:grid;grid-template-rows:auto 1fr auto;gap:26px;box-sizing:border-box}\n.project-viewer-sheet-header{border-bottom:2px solid #C5D0CB;padding-bottom:22px;display:flex;justify-content:space-between;align-items:flex-end}\n.project-viewer-sheet-header small{font-size:22px;color:#2E9A67;direction:ltr}\n.project-viewer-sheet-header strong{font-size:34px}\n.project-viewer-sheet-content{border:3px dashed #9baaa3;background:linear-gradient(135deg,#F0F5F1,#E5ECE7);display:grid;place-items:center;text-align:center;padding:40px}\n.project-viewer-sheet-content strong{display:block;font-size:30px;margin:15px 0}\n.project-viewer-sheet-content span{font-size:21px;color:#5C6F6B;line-height:1.8;display:block}\n.project-viewer-sheet-footer{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #C5D0CB;padding-top:16px;font-size:18px;color:#5C6F6B}\n.project-viewer-image{position:absolute;left:50%;top:50%;transform-origin:center center;max-width:none;max-height:none;user-select:none;-webkit-user-drag:none;pointer-events:none;box-shadow:0 12px 60px rgba(0,0,0,.45)}\n.project-viewer-hint{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);background:rgba(16,25,22,.88);border:1px solid #52645b;border-radius:3px;padding:7px 12px;color:#dbe7e0;font-size:11px;white-space:nowrap;pointer-events:none}\n@media(max-width:760px){\n .project-info-backdrop{padding:0}\n .project-info-dialog{width:100%;height:100dvh;max-height:100dvh;border:0;grid-template-rows:auto minmax(0,1fr) auto}\n .project-info-header{padding:12px 14px}\n .fp .project-info-dialog header.project-info-header{padding:12px 14px;align-items:center;flex-wrap:nowrap}\n .project-info-header h2{font-size:16px}\n .project-info-emblem{width:38px;height:38px}\n .project-info-body{padding:14px}\n .project-info-hero{grid-template-columns:1fr}\n .project-info-hero-copy{min-height:0;padding:17px}\n .project-info-hero-copy h3{font-size:18px}\n .project-info-stamp{grid-template-columns:1fr 1fr}\n .project-info-grid{grid-template-columns:1fr}\n .project-diagram-grid{grid-template-columns:1fr}\n .project-diagram-thumb{aspect-ratio:16/8}\n .project-source-footer{align-items:flex-start;flex-direction:column;padding:10px 14px}\n .project-source-actions{width:100%}\n .project-source-link{flex:1}\n .project-viewer-toolbar{padding:8px;align-items:flex-start}\n .project-viewer-title strong{font-size:11px}\n .project-viewer-actions{gap:4px;flex-wrap:wrap;justify-content:flex-end}\n .project-viewer-btn{height:32px;min-width:32px;padding:0 7px}\n .project-viewer-hint{max-width:90%;white-space:normal;text-align:center}\n}\n";

function DiagramViewer({
  diagram,
  onClose,
}: {
  diagram: DiagramItem;
  onClose: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.55);
  const [imageSize, setImageSize] = useState({ width: diagram.width, height: diagram.height });
  const [dragging, setDragging] = useState(false);

  const fitToScreen = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const availableWidth = Math.max(240, stage.clientWidth - 64);
    const availableHeight = Math.max(240, stage.clientHeight - 64);
    const nextZoom = Math.min(availableWidth / imageSize.width, availableHeight / imageSize.height, 1);
    setZoom(nextZoom);
    setOffset({ x: 0, y: 0 });
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(fitToScreen);
    const onResize = () => fitToScreen();
    window.addEventListener('resize', onResize);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') setOffset((prev) => ({ ...prev, x: prev.x + 90 }));
      if (event.key === 'ArrowRight') setOffset((prev) => ({ ...prev, x: prev.x - 90 }));
      if (event.key === 'ArrowUp') setOffset((prev) => ({ ...prev, y: prev.y + 90 }));
      if (event.key === 'ArrowDown') setOffset((prev) => ({ ...prev, y: prev.y - 90 }));
      if (event.key === '+' || event.key === '=') setZoom((prev) => Math.min(3, prev * 1.15));
      if (event.key === '-') setZoom((prev) => Math.max(0.2, prev / 1.15));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [diagram.id, imageSize.width, imageSize.height]);

  const changeZoom = (factor: number) => setZoom((prev) => Math.max(0.15, Math.min(4, prev * factor)));

  return (
    <div className="project-viewer-backdrop" role="dialog" aria-modal="true" aria-label={diagram.title}>
      <div className="project-viewer-toolbar">
        <div className="project-viewer-title">
          <strong>{diagram.title}</strong>
          <span>برای جابه‌جایی، برگه را بکشید؛ با چرخ ماوس یا دکمه‌ها بزرگ‌نمایی کنید.</span>
        </div>
        <div className="project-viewer-actions">
          <button type="button" className="project-viewer-btn" title="کوچک‌نمایی" aria-label="کوچک‌نمایی" onClick={() => changeZoom(0.82)}><ZoomOut size={16} /></button>
          <button type="button" className="project-viewer-btn" title="بزرگ‌نمایی" aria-label="بزرگ‌نمایی" onClick={() => changeZoom(1.22)}><ZoomIn size={16} /></button>
          <button type="button" className="project-viewer-btn" title="حرکت به راست" aria-label="حرکت به راست" onClick={() => setOffset((prev) => ({ ...prev, x: prev.x + 140 }))}><ArrowRight size={16} /></button>
          <button type="button" className="project-viewer-btn" title="حرکت به چپ" aria-label="حرکت به چپ" onClick={() => setOffset((prev) => ({ ...prev, x: prev.x - 140 }))}><ArrowLeft size={16} /></button>
          <button type="button" className="project-viewer-btn" title="نمایش کامل برگه" onClick={fitToScreen}><Maximize2 size={15} /><span>جا دادن</span></button>
          <button type="button" className="project-viewer-btn" title="بستن نمایشگر" aria-label="بستن نمایشگر" onClick={onClose}><X size={17} /></button>
        </div>
      </div>

      <div
        ref={stageRef}
        className={'project-viewer-stage' + (dragging ? ' dragging' : '')}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          const dx = event.clientX - drag.x;
          const dy = event.clientY - drag.y;
          dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
          setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
        }}
        onPointerUp={(event) => {
          if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onWheel={(event) => {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            changeZoom(event.deltaY < 0 ? 1.08 : 0.92);
          } else {
            setOffset((prev) => ({ x: prev.x - event.deltaX, y: prev.y - event.deltaY }));
          }
        }}
      >
        {diagram.src && (
          <img
            className="project-viewer-image"
            src={diagram.src}
            alt={diagram.title}
            draggable={false}
            onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            style={{
              width: imageSize.width,
              height: imageSize.height,
              transform: 'translate(-50%, -50%) translate(' + offset.x + 'px, ' + offset.y + 'px) scale(' + zoom + ')',
            }}
          />
        )}
        <div className="project-viewer-hint">حرکت: کشیدن برگه یا کلیدهای جهت‌نما · بزرگ‌نمایی: Ctrl + چرخ ماوس یا دکمه‌های بالا</div>
      </div>
    </div>
  );
}

export function ProjectInfoModal({ open, onClose }: ProjectInfoModalProps) {
  const [activeDiagram, setActiveDiagram] = useState<DiagramItem | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      setActiveDiagram(null);
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !activeDiagram) onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeDiagram]);

  if (!open) return null;

  return (
    <>
      <style>{modalCss}</style>
      <div className="project-info-backdrop" role="presentation" onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <section className="project-info-dialog" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="project-info-title">
          <header className="project-info-header">
            <div className="project-info-heading">
              <div className="project-info-emblem">H</div>
              <div>
                <h2 id="project-info-title">پروژه حسین شوشی استاد احمدیان</h2>
                <p className="project-info-subtitle">HAND ORTHOSIS CAD</p>
              </div>
            </div>
            <button type="button" className="project-info-close" onClick={onClose} aria-label="بستن پنجره"><X size={18} /></button>
          </header>

          <div className="project-info-body">
            <section className="project-info-hero">
              <div className="project-info-hero-copy">
                <span className="project-info-kicker">BIOMEDICAL ENGINEERING · CAD DESIGN</span>
                <h3>سامانه طراحی و شخصی‌سازی ارتز دست</h3>
                <p>این پروژه یک محیط طراحی پارامتریک برای ساخت و بررسی ارتز دست و مچ است. کاربر اندازه‌های آناتومیکی و پارامترهای طراحی را وارد می‌کند، شکل دوبعدی و مدل سه‌بعدی را می‌بیند و ویژگی‌های هندسی طرح را بررسی می‌کند.</p>
              </div>
              <div className="project-info-stamp">
                <div className="project-info-stamp-card"><span>عنوان انگلیسی</span><strong dir="ltr">Hand Orthosis CAD</strong></div>
                <div className="project-info-stamp-card"><span>حوزه پروژه</span><strong>مهندسی پزشکی و طراحی CAD</strong></div>
                <div className="project-info-stamp-card"><span>طراحی و توسعه</span><strong>حسین شوشی</strong></div>
                <div className="project-info-stamp-card"><span>استاد</span><strong>احمدیان</strong></div>
              </div>
            </section>

            <section className="project-info-section">
              <div className="project-info-section-head"><Layers3 size={18} /><h3>بخش‌های اصلی نرم‌افزار</h3></div>
              <div className="project-info-grid">
                <article className="project-info-card"><h4>اندازه‌گیری و راهنمای آناتومی</h4><p>ثبت اندازه‌های موردنیاز، راهنمای تصویری نقاط مرجع و کنترل ورودی‌ها.</p></article>
                <article className="project-info-card"><h4>طراحی دوبعدی و سه‌بعدی</h4><p>نمایش الگوی فنی، پوسته ارتز و امکان مشاهده مدل با چرخش و بزرگ‌نمایی.</p></article>
                <article className="project-info-card"><h4>شخصی‌سازی طراحی</h4><p>تنظیم الگوهای تهویه در نواحی مختلف، جایگاه بندها و ضخامت نواحی.</p></article>
                <article className="project-info-card"><h4>تحلیل هندسی</h4><p>محاسبه ویژگی‌هایی مانند حجم، ابعاد، تعداد بازشوها و نسبت سطح باز.</p></article>
                <article className="project-info-card"><h4>مقایسه طرح‌ها</h4><p>مقایسه نسخه‌های پارامتریک بر اساس شاخص‌های هندسی محاسبه‌شده.</p></article>
                <article className="project-info-card"><h4>خروجی و مستندسازی</h4><p>دریافت فایل‌های طراحی و گزارش مشخصات نسخه انتخاب‌شده.</p></article>
              </div>
            </section>

            <section className="project-info-section">
              <div className="project-info-section-head"><Settings2 size={18} /><h3>فناوری‌ها و ابزارهای توسعه</h3></div>
              <div className="project-info-tags">
                <span className="project-info-tag"><b>01</b> React 19</span>
                <span className="project-info-tag"><b>02</b> TypeScript</span>
                <span className="project-info-tag"><b>03</b> Vite</span>
                <span className="project-info-tag"><b>04</b> Three.js</span>
                <span className="project-info-tag"><b>05</b> WebGL</span>
                <span className="project-info-tag"><b>06</b> Three.js OrbitControls</span>
                <span className="project-info-tag"><b>07</b> SVG</span>
                <span className="project-info-tag"><b>08</b> Tailwind CSS</span>
                <span className="project-info-tag"><b>09</b> Lucide React</span>
              </div>
              <div className="project-info-note">
                کل نرم‌افزار در حال حاضر به‌صورت یک اپلیکیشن فرانت‌اند اجرا می‌شود.
                رابط کاربری و مدیریت وضعیت با React و TypeScript انجام می‌شود؛
                محاسبات هندسی و ساخت الگوی دوبعدی در ماژول‌های TypeScript قرار دارند؛
                و نمایش مدل سه‌بعدی، نورپردازی، متریال و کنترل دوربین با Three.js و WebGL انجام می‌شود.
              </div>
              <div className="project-info-note">
                برنامه به‌صورت مستقیم در مرورگر اجرا می‌شود؛ محاسبات هندسی، پیش‌نمایش تعاملی
                و خروجی‌های فعلی در همان محیط انجام می‌شوند و به سرویس جداگانه وابسته نیستند.
              </div>
            </section>

            <section className="project-info-section">
              <div className="project-info-section-head"><GitBranch size={18} /><h3>نمودارها و مستندات پروژه</h3></div>
              <div className="project-diagram-grid">
                {DIAGRAMS.map((diagram) => (
                  <button key={diagram.id} type="button" className="project-diagram-card" onClick={() => setActiveDiagram(diagram)}>
                    <div className="project-diagram-thumb">
                      <img src={diagram.src} alt={diagram.title} loading="lazy" />
                      <span className="project-diagram-zoom"><Maximize2 size={12} /> مشاهده تمام‌صفحه</span>
                    </div>
                    <div className="project-diagram-meta"><strong>{diagram.title}</strong><span>{diagram.description}</span></div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <footer className="project-source-footer">
            <div className="project-source-copy">
              <strong>سورس کد و مخزن پروژه</strong>
              <span>github.com/hoseinshooshi/FORTE</span>
            </div>
            <div className="project-source-actions">
              <a className="project-source-link secondary" href="https://github.com/hoseinshooshi/FORTE_PROJECT/tree/main/src" target="_blank" rel="noreferrer"><Code2 size={15} /> مشاهده فایل‌های کد <ExternalLink size={12} /></a>
              <a className="project-source-link" href="https://github.com/hoseinshooshi/FORTE_PROJECT" target="_blank" rel="noreferrer"><GitBranch size={15} /> مخزن پروژه <ExternalLink size={12} /></a>
            </div>
          </footer>
        </section>
      </div>

      {activeDiagram ? <DiagramViewer diagram={activeDiagram} onClose={() => setActiveDiagram(null)} /> : null}
    </>
  );
}
