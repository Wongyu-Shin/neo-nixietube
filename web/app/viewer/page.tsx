import { Suspense } from "react";
import Viewer from "./Viewer";
import "./viewer.css";
export const metadata = { title: "3D 관찰실" };
export default function Page() {
  return (
    <Suspense fallback={<div className="limit scope">3D 관찰실을 준비합니다.</div>}>
      <Viewer />
    </Suspense>
  );
}
