import { useState, useEffect, useRef, useCallback } from "react";

export default function Scanner({ onDetect, onClose }) {
  const videoRef=useRef(null),canvasRef=useRef(null),rafRef=useRef(null),streamRef=useRef(null);
  const [error,setError]=useState(""),[hint,setHint]=useState("Aponte a câmera para um QR ou código de barras");
  const tick=useCallback(()=>{
    const v=videoRef.current,c=canvasRef.current;
    if(!v||!c||v.readyState!==4){rafRef.current=requestAnimationFrame(tick);return;}
    c.width=v.videoWidth;c.height=v.videoHeight;
    const ctx=c.getContext("2d");ctx.drawImage(v,0,0);
    const img=ctx.getImageData(0,0,c.width,c.height);
    if(window.jsQR){const code=window.jsQR(img.data,img.width,img.height,{inversionAttempts:"dontInvert"});if(code){onDetect(code.data);return;}}
    rafRef.current=requestAnimationFrame(tick);
  },[onDetect]);
  useEffect(()=>{
    if(!window.jsQR){const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js";s.onload=()=>setHint("Pronto — aponte para o código");document.head.appendChild(s);}
    navigator.mediaDevices?.getUserMedia({video:{facingMode:"environment"}})
      .then(stream=>{streamRef.current=stream;if(videoRef.current){videoRef.current.srcObject=stream;videoRef.current.play();}rafRef.current=requestAnimationFrame(tick);})
      .catch(()=>setError("Acesso à câmera negado."));
    return()=>{cancelAnimationFrame(rafRef.current);streamRef.current?.getTracks().forEach(t=>t.stop());};
  },[tick]);
  return(
    <div style={{position:"fixed",inset:0,zIndex:100,background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
      <div style={{width:"100%",maxWidth:420,padding:"0 16px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:22,color:"#f59e0b",letterSpacing:2}}>ESCANEAR CÓDIGO</span>
          <button onClick={onClose} style={{background:"#1f1f1f",border:"1px solid #333",color:"#aaa",borderRadius:8,padding:"6px 14px",cursor:"pointer",fontSize:13}}>✕ Fechar</button>
        </div>
        {error?<div style={{background:"#3b0000",border:"1px solid #ef4444",borderRadius:12,padding:24,color:"#fca5a5",textAlign:"center",fontFamily:"monospace"}}>{error}</div>
        :<>
          <div style={{position:"relative",borderRadius:16,overflow:"hidden",border:"2px solid #f59e0b",boxShadow:"0 0 30px rgba(245,158,11,.3)"}}>
            <video ref={videoRef} style={{width:"100%",display:"block",background:"#000"}} playsInline muted/>
            <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",pointerEvents:"none"}}>
              <div style={{width:200,height:200,position:"relative"}}>
                {["tl","tr","bl","br"].map(c=><div key={c} style={{position:"absolute",width:24,height:24,borderColor:"#f59e0b",borderStyle:"solid",borderWidth:0,...(c==="tl"?{top:0,left:0,borderTopWidth:3,borderLeftWidth:3,borderTopLeftRadius:4}:{}),...(c==="tr"?{top:0,right:0,borderTopWidth:3,borderRightWidth:3,borderTopRightRadius:4}:{}),...(c==="bl"?{bottom:0,left:0,borderBottomWidth:3,borderLeftWidth:3,borderBottomLeftRadius:4}:{}),...(c==="br"?{bottom:0,right:0,borderBottomWidth:3,borderRightWidth:3,borderBottomRightRadius:4}:{})}}/>)}
              </div>
            </div>
          </div>
          <canvas ref={canvasRef} style={{display:"none"}}/>
          <p style={{color:"#6b7280",fontSize:13,textAlign:"center",marginTop:12,fontFamily:"monospace"}}>{hint}</p>
        </>}
      </div>
    </div>
  );
}
