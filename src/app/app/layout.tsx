import type {ReactNode} from "react";
import ThemeControl from "./theme-control";
import "./workspace.css";

export default function FoundationLayout({children}:{children:ReactNode}){
 return <div className="foundation-workspace">
  <a className="foundation-skip" href="#foundation-main">Skip to content</a>
  <header className="foundation-header"><div className="foundation-header-inner"><div><strong className="foundation-brand">ACADYRA</strong><p>Beyond the Classroom.</p></div><ThemeControl/></div></header>
  <div className="foundation-banner">Local development preview · Synthetic data only · CSE candidate catalogue</div>
  {children}
  <footer className="foundation-footer">ACADYRA · Academic Intelligence Platform · Independent of KTU</footer>
 </div>;
}
