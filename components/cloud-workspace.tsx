"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { createClient, type SupabaseClient, type Session } from "@supabase/supabase-js";
import { Cloud, CloudUpload, Download, LockKeyhole, LogOut, RefreshCw, Trash2 } from "lucide-react";
import type { FarmScan } from "@/lib/farmmind";
import { snapshotRecords, validateSnapshot, restoreSnapshot } from "@/lib/cloud-records";

type RecordSummary={id:string;kind:"workspace"|"scan";title:string;created_at:string};
type Mode="signin"|"signup"|"reset"|"recovery";
const TABLE="farmmind_records";
const downloadJson=(name:string,value:unknown)=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download=name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export default function CloudWorkspace({scan}:{scan:FarmScan|null}){
  const [client,setClient]=useState<SupabaseClient|null>(null);
  const [configured,setConfigured]=useState<boolean|null>(null);
  const [authEmailsEnabled,setAuthEmailsEnabled]=useState(false);
  const [session,setSession]=useState<Session|null>(null);
  const [mode,setMode]=useState<Mode>("signin");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [records,setRecords]=useState<RecordSummary[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const owner=useRef<string|null>(null);

  useEffect(()=>{
    let active=true;
    let subscription:{unsubscribe:()=>void}|undefined;
    fetch("/api/account-config",{cache:"no-store"})
      .then(r=>{if(!r.ok)throw Error("Account configuration unavailable.");return r.json();})
      .then(config=>{
        if(!active)return;
        if(!config.configured){setConfigured(false);return;}
        setAuthEmailsEnabled(config.authEmailsEnabled===true);
        const supabase=createClient(config.url,config.key,{
          auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"farmmind-auth-v1"}
        });
        setClient(supabase);setConfigured(true);
        subscription=supabase.auth.onAuthStateChange((event,next)=>{
          if(!active)return;
          const id=next?.user.id??null;
          if(owner.current!==id){owner.current=id;setRecords([]);setLoaded(false);}
          setSession(next);
          if(event==="PASSWORD_RECOVERY"){setMode("recovery");setMessage("Choose a new password.");window.setTimeout(()=>document.getElementById("workspace")?.scrollIntoView({behavior:"smooth"}),100);}
          if(event==="SIGNED_OUT"){setMode("signin");setPassword("");}
        }).data.subscription;
      }).catch(()=>{if(active){setConfigured(false);setMessage("Account service could not be reached.");}});
    return ()=>{active=false;subscription?.unsubscribe();};
  },[]);

  async function refresh(){
    if(!client||!session)return;
    const userId=session.user.id;
    const {data,error}=await client.from(TABLE).select("id,kind,title,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(50);
    if(owner.current!==userId)return;
    if(error){setMessage("Cloud records could not be loaded: "+error.message);return;}
    setRecords((data??[]) as RecordSummary[]);setLoaded(true);
  }
  useEffect(()=>{
    if(client&&session?.user.id){void refresh();}
    // Refresh on identity change, not every token rotation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[client,session?.user.id]);

  async function authenticate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!client||busy)return;
    if((mode==="signup"||mode==="reset")&&!authEmailsEnabled){setMessage("Account registration and password recovery are unavailable until production email delivery is verified. Use the local backup tools above in the meantime.");return;}
    setBusy(true);setMessage("");
    try{
      const address=email.trim();
      const redirectTo=window.location.origin+"/workspace";
      if(mode==="signup"){
        const {data,error}=await client.auth.signUp({email:address,password,options:{emailRedirectTo:redirectTo}});
        if(error)throw error;
        setMessage(data.session?"Account created.":"Check your email for a confirmation link before signing in.");
        setMode("signin");
      }else if(mode==="reset"){
        const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo});if(error)throw error;
        setMessage("If an account exists, check your email for a password reset link.");setMode("signin");
      }else if(mode==="recovery"){
        const {error}=await client.auth.updateUser({password});if(error)throw error;
        setMode("signin");setMessage("Password updated.");
      }else{
        const {error}=await client.auth.signInWithPassword({email:address,password});if(error)throw error;
        setMessage("Signed in. Your private workspace is ready.");
      }
      setPassword("");
    }catch(error){setMessage(error instanceof Error?error.message:"Authentication failed. Try again.");}
    finally{setBusy(false);}
  }

  async function save(kind:"workspace"|"scan"){
    if(!client||!session||busy)return;
    const userId=session.user.id;
    setBusy(true);setMessage("");
    try{
      const payload=kind==="scan"?scan:snapshotRecords(window.localStorage);
      if(!payload)throw Error("Run a field scan first.");
      if(kind==="workspace"){
        const valid=validateSnapshot(payload);
        if(!valid||!Object.keys(valid.records).length)throw Error("There are no valid local farm records to back up.");
      }
      if(new TextEncoder().encode(JSON.stringify(payload)).byteLength>750000)throw Error("This record is too large for cloud storage.");
      const title=kind==="scan"&&scan?scan.input.crop+" · "+scan.input.latitude.toFixed(4)+", "+scan.input.longitude.toFixed(4):"Fieldbook and journal backup";
      const {error}=await client.from(TABLE).insert({kind,title,payload,user_id:userId});
      if(error)throw error;
      if(owner.current===userId){setMessage("Saved to your private cloud workspace.");await refresh();}
    }catch(error){if(owner.current===userId)setMessage(error instanceof Error?error.message:"Could not save record.");}
    finally{setBusy(false);}
  }

  function exportLocal(){
    try{
      const snapshot=validateSnapshot(snapshotRecords(window.localStorage));
      if(!snapshot||!Object.keys(snapshot.records).length)throw Error("No valid local farm records to export.");
      downloadJson("farmmind-workspace-"+new Date().toISOString().slice(0,10)+".json",snapshot);
      setMessage("Local backup exported. Keep it private; it contains farm locations and journal notes.");
    }catch(error){setMessage(error instanceof Error?error.message:"Export failed.");}
  }
  async function importLocal(file:File|null){
    if(!file||busy)return;
    setBusy(true);
    try{
      if(file.size>1000000)throw Error("Backup file must be smaller than 1 MB.");
      const snapshot=validateSnapshot(JSON.parse(await file.text()));
      if(!snapshot)throw Error("This is not a valid FarmMind workspace backup.");
      if(!window.confirm("Restore this backup? Matching local records will be replaced. Other records will remain."))return;
      restoreSnapshot(window.localStorage,snapshot);
      window.location.reload();
    }catch(error){setMessage(error instanceof Error?error.message:"Restore failed.");}
    finally{setBusy(false);}
  }
  async function openRecord(record:RecordSummary,restore=false){
    if(!client||!session||busy)return;
    const userId=session.user.id;
    if(restore&&!window.confirm("Restore this backup to this browser? Matching local farm records will be replaced. Other local records are kept. Only restore on a device you trust."))return;
    setBusy(true);setMessage("");
    try{
      const {data,error}=await client.from(TABLE).select("payload").eq("id",record.id).eq("user_id",userId).single();
      if(error||!data)throw Error(error?.message??"Record unavailable.");
      if(owner.current!==userId)return;
      if(restore){
        const snapshot=validateSnapshot(data.payload);if(!snapshot)throw Error("The cloud backup is invalid.");
        restoreSnapshot(window.localStorage,snapshot);
        window.location.reload();
      }else{downloadJson("farmmind-"+record.kind+"-"+record.id+".json",data.payload);setMessage("Record exported.");}
    }catch(error){setMessage(error instanceof Error?error.message:"Could not open record.");}
    finally{setBusy(false);}
  }

  async function remove(record:RecordSummary){
    if(!client||!session||busy||!window.confirm("Permanently delete this cloud record?"))return;
    const userId=session.user.id;
    setBusy(true);setMessage("");
    try{
      const {error}=await client.from(TABLE).delete().eq("id",record.id).eq("user_id",userId);
      if(error)throw error;
      if(owner.current===userId){setMessage("Cloud record deleted.");await refresh();}
    }catch(error){setMessage(error instanceof Error?error.message:"Could not delete record.");}
    finally{setBusy(false);}
  }

  return <section className="cloud-workspace" id="workspace">
    <div className="cloud-heading"><div><span className="eyebrow">YOUR FARM / PRIVATE WORKSPACE</span><h2>One farm. All your records.</h2><p>Save fieldbooks, boundaries, journals and actual scan reports to your own account. Sign in on another device to retrieve them.</p></div><span className="cloud-emblem"><Cloud size={26}/></span></div>
    <div className="cloud-device-tools"><div><h3>Portable local backup</h3><p>Export or restore your own field records without an account or an API key. Authentication tokens and unrelated browser data are excluded.</p></div><div className="cloud-actions"><button type="button" disabled={busy} onClick={exportLocal}><Download size={16}/> Export local backup</button><label className="cloud-file-button">Import local backup<input type="file" accept=".json,application/json" aria-label="Import local backup" disabled={busy} onChange={e=>{const file=e.target.files?.[0]??null;e.target.value="";void importLocal(file);}}/></label></div></div>
    {configured===null?<p role="status">Checking account availability…</p>:configured===false?<div className="cloud-notice"><LockKeyhole size={18}/><p>Cloud accounts are not configured. Local field scans, fieldbooks and journals still work on this device.</p></div>:null}
    {configured&&(!session||mode==="recovery")?<div className="cloud-auth">
      <div><span className="eyebrow">SECURE ACCOUNT</span><h3>{mode==="signup"?"Create your account":mode==="reset"?"Reset your password":mode==="recovery"?"Choose a new password":"Sign in to FarmMind"}</h3><p>Use your own email. No sample accounts, shared passwords or public farm records.</p></div>
      <form onSubmit={authenticate}>
        {mode!=="recovery"?<label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>:null}
        {mode!=="reset"?<label>Password<input type="password" autoComplete={mode==="signin"?"current-password":"new-password"} required minLength={mode==="signin"?1:12} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signin"?"Your password":"At least 12 characters"}/></label>:null}
        <button type="submit" className="cloud-primary" disabled={busy}>{busy?"Processing…":mode==="signup"?"Create account":mode==="reset"?"Send reset link":mode==="recovery"?"Update password":"Sign in"}</button>
        {mode!=="recovery"&&authEmailsEnabled?<div className="cloud-actions"><button type="button" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setMessage("");setPassword("");}}>{mode==="signin"?"Create an account":"Back to sign in"}</button>{mode==="signin"?<button type="button" onClick={()=>{setMode("reset");setMessage("");setPassword("");}}>Forgot password?</button>:null}</div>:null}
        {mode==="signin"&&!authEmailsEnabled?<p className="cloud-fineprint">New account registration and password recovery will be enabled after the production email sender is verified. Local backups are available now.</p>:null}
      </form>
    </div>:null}
    {configured&&session&&mode!=="recovery"?<div className="cloud-dashboard">
      <div className="cloud-account"><div><span className="eyebrow">SIGNED IN</span><strong>{session.user.email}</strong></div><button type="button" disabled={busy} onClick={async()=>{const {error}=await client?.auth.signOut({scope:"local"})??{error:null};if(error)setMessage(error.message);else setMessage("Signed out. Local records are unchanged.");}}><LogOut size={15}/> Sign out</button></div>
      <div className="cloud-save-grid">
        <article><CloudUpload size={21}/><h3>Back up this device</h3><p>Copies the saved fields, drawn boundaries and crop journals currently stored in this browser. Only upload records you own.</p><button className="cloud-primary" disabled={busy} onClick={()=>save("workspace")}>Save local records</button></article>
        <article><Cloud size={21}/><h3>Archive your latest scan</h3><p>Keep a dated snapshot of the original readings and source metadata, including unavailable values.</p><button className="cloud-primary" disabled={busy||!scan} onClick={()=>save("scan")}>{scan?"Save current scan":"Run a scan first"}</button></article>
      </div>
      <div className="cloud-list-title"><h3>Cloud archive</h3><button type="button" disabled={busy} onClick={()=>refresh()}><RefreshCw size={14}/> Refresh</button></div>
      {!loaded?<p>Loading saved records…</p>:!records.length?<p>No cloud records yet. Save a fieldbook or scan to start.</p>:records.map(record=><div className="cloud-record" key={record.id}><div><strong>{record.title}</strong><small>{record.kind==="scan"?"Scan report":"Workspace backup"} · {new Date(record.created_at).toLocaleString()}</small></div><div className="cloud-actions">{record.kind==="workspace"?<button disabled={busy} onClick={()=>openRecord(record,true)}>Restore</button>:null}<button disabled={busy} aria-label={"Download "+record.title} onClick={()=>openRecord(record)}><Download size={16}/></button><button disabled={busy} aria-label={"Delete "+record.title} onClick={()=>remove(record)}><Trash2 size={16}/></button></div></div>)}
      <p className="cloud-fineprint">Cloud backups are manual, not continuous synchronization. The archive shows the latest 50 records. Sign-out does not erase this device’s local fieldbook.</p>
    </div>:null}
    {message?<p className="cloud-message" role="status" aria-live="polite">{message}</p>:null}
  </section>;
}
