export default function JourneyDepth({scene}){
 return <div className={'journey-depth depth-'+scene} aria-hidden="true">
 {scene==='planning'?<div className="depth-model"><i className="model-floor"/><i className="model-wall wall-a"/><i className="model-wall wall-b"/><i className="model-wall wall-c"/><i className="model-sofa"/><i className="model-table"/></div>:scene==='inspiration'||scene==='marketplace'?<div className="depth-swatches"><i/><i/><i/></div>:scene==='professionals'?<div className="depth-focus"><i/><i/><i/></div>:scene==='projects'?<div className="depth-docs"><i/><i/><i/></div>:<div className="depth-complete"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="24" cy="24" r="20"/><path d="m14 24 7 7 13-15"/></svg></div>}
 </div>
}
