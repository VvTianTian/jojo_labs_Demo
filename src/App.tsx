import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { HomePage } from "./demos/HomePage";
import { PictureBookEditor } from "./demos/picture-book-editor";
import { FlowchartDemo } from "./demos/flowchart";
import { CascaderSelectDemo } from "./demos/cascader-select";
import { CoverGenerator } from "./demos/cover-generator";
import { AnimationBookEditor } from "./demos/animation-book";
import { trackPageView } from "./analytics";

const LearningNotesEditor = lazy(() => import("./demos/learning-notes/LearningNotesEditor")
  .then(({ LearningNotesEditor }) => ({ default: LearningNotesEditor })));

function AnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== "/cover-generator") return;
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  return null;
}

function App() {
  const audioDemo = new URLSearchParams(useLocation().search).get("demo") === "audio";
  return (
    <>
      <AnalyticsTracker />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/picture-book/*" element={<PictureBookEditor />} />
        <Route path="/flowchart/*" element={<FlowchartDemo />} />
        <Route path="/cascader-select" element={<CascaderSelectDemo />} />
        <Route path="/cover-generator" element={<CoverGenerator />} />
        <Route path="/animation-book" element={<AnimationBookEditor />} />
        <Route path="/learning-notes" element={(
          <Suspense fallback={<p role="status">正在加载学习笔记…</p>}>
            <LearningNotesEditor key={String(audioDemo)} audioDemo={audioDemo} />
          </Suspense>
        )} />
      </Routes>
    </>
  );
}

export default App;
