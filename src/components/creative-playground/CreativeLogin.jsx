import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckSquare, Users, ChartNoAxesColumn, Mail, LockKeyhole, Eye, EyeOff, Sparkles, ArrowLeft, LoaderCircle, GitBranch } from 'lucide-react';
import { PlaygroundLogo, PlaygroundArt, PlaygroundButton, PlaygroundThemeSwitcher } from './PlaygroundUI.jsx';
import { usePlaygroundTheme } from './usePlaygroundTheme.js';
import { EASE_OUT_SNAPPY, SPRING_BOUNCY, fadeUpItem, staggerContainer } from '../../utils/motionConfig.js';
import { SplitTextReveal } from '../common/MotionPrimitives.jsx';

/**
 * Presentational login. Provide onSignIn({email,password}) with your existing auth flow.
 * Resolving or rejecting the callback is the responsibility of the host; never store credentials here.
 * Demo mode intentionally never invokes an authentication service.
 */
export default function CreativeLogin({
  homeHref='/', registerHref='/register', forgotHref='/forgot-password',
  onSignIn, onGoogle, onGithub, busy=false, error='', themePreference, onThemeChange,
  demo=false, demoHref='/?page=dashboard',
}={}) {
  const theme = usePlaygroundTheme(themePreference,onThemeChange);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [visible,setVisible] = useState(false);
  const [pending,setPending] = useState(false);
  const [localError,setLocalError] = useState('');
  const loading = pending || busy;
  async function submit(event) {
    event.preventDefault();
    if(demo || !onSignIn || loading) return;
    setPending(true);setLocalError('');
    try { await onSignIn({email:email.trim(),password}); }
    catch (err) { setLocalError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.'); }
    finally { setPending(false); }
  }
  const providers = [[onGoogle,'Google','G'],[onGithub,'GitHub',null]].filter(([fn])=>typeof fn==='function');
  const activeError = localError || error;

  return <div className={'pg-root pg-auth'+(theme.dark?' pg-dark':'')}>
    <a href="#login-form" className="pg-skip">Skip to login</a>
    <section className="pg-auth-story" aria-label="About TaskFlow">
      <PlaygroundLogo href={homeHref}/>
      <motion.div className="pg-auth-copy" variants={staggerContainer(0.14, 0.08)} initial="hidden" animate="visible">
        <h1>
          <SplitTextReveal text="Plan, collaborate" trigger="mount" delay={0.1} />
          <br className="pg-wide-break" />{' '}
          <SplitTextReveal text="and get" trigger="mount" delay={0.34} />{' '}
          <span className="pg-highlight pg-highlight-sweep">more done.</span>
        </h1>
        <motion.p variants={fadeUpItem}>Your all-in-one workspace for tasks, projects, and teams.</motion.p>
        <motion.ul variants={fadeUpItem}>
          {[[CheckSquare,'Stay organized','yellow'],[Users,'Work better together','coral'],[ChartNoAxesColumn,'Track real progress','green']].map(([Icon,label,color])=>(
            <li key={label}><span className={'pg-story-icon pg-'+color}><Icon size={21} strokeWidth={2.4}/></span>{label}</li>
          ))}
        </motion.ul>
      </motion.div>
      <motion.div
        className="pg-auth-illustration"
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, delay: 0.25, ease: EASE_OUT_SNAPPY }}
      >
        <div className="pg-auth-blob"/>
        <motion.span
          className="pg-auth-spark"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...SPRING_BOUNCY, delay: 0.52 }}
        >
          <Sparkles size={47}/>
        </motion.span>
        <PlaygroundArt kind="hero" className="pg-art-float"/>
        <motion.span
          className="pg-art-sticker pg-yellow"
          initial={{ scale: 0.75, opacity: 0, rotate: -18 }}
          animate={{ scale: 1, opacity: 1, rotate: -12 }}
          transition={{ ...SPRING_BOUNCY, delay: 0.42 }}
        >
          <CheckSquare size={28}/><i/><i/>
        </motion.span>
        <motion.span
          className="pg-art-sticker pg-green pg-sticker-people"
          initial={{ scale: 0.75, opacity: 0, rotate: 16 }}
          animate={{ scale: 1, opacity: 1, rotate: 9 }}
          transition={{ ...SPRING_BOUNCY, delay: 0.56 }}
        >
          <Users size={30}/>
        </motion.span>
      </motion.div>
    </section>

    <main className="pg-auth-main" id="login-form">
      <div className="pg-auth-top"><a href={homeHref}><ArrowLeft size={17}/> Home</a><PlaygroundThemeSwitcher {...theme}/></div>
      <motion.div className="pg-auth-formwrap" variants={staggerContainer(0.11, 0.08)} initial="hidden" animate="visible">
        <motion.div variants={fadeUpItem} className="pg-auth-tabs" aria-label="Account access">
          <span aria-current="page">Log in</span>
          {demo?<a href="/?page=login#signup-note" onClick={e=>{e.preventDefault();setLocalError('Registration is available in your original TaskFlow application. This preview is not connected to Supabase.');}}>Sign up</a>:<a href={registerHref}>Sign up</a>}
        </motion.div>
        <motion.div variants={fadeUpItem} className="pg-auth-heading">
          <h2>
            <SplitTextReveal text="Welcome" trigger="mount" delay={0.06} />{' '}
            <span className="pg-underline-sweep">back!</span>
          </h2>
          <p>Log in to your TaskFlow account.</p>
        </motion.div>
        {demo&&<div className="pg-notice" role="status">Design preview. No real authentication — please use the demo workspace, not your real credentials.</div>}
        <motion.form variants={fadeUpItem} className="pg-login-form" onSubmit={submit}>
          <label htmlFor="pg-email">Email</label>
          <div className="pg-input-wrap">
            <Mail size={19}/>
            <input id="pg-email" type="email" name="email" autoComplete={demo?'off':'username'} value={demo?'demo@taskflow.example':email} readOnly={demo} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" required disabled={loading}/>
          </div>
          <label htmlFor="pg-password">Password</label>
          <div className="pg-input-wrap">
            <LockKeyhole size={19}/>
            <input id="pg-password" type={visible?'text':'password'} name="password" autoComplete={demo?'off':'current-password'} value={demo?'demopassword':password} readOnly={demo} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required disabled={loading}/>
            <button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(v=>!v)}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={visible ? 'hide' : 'show'}
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.75, opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  style={{ display: 'inline-flex' }}
                >
                  {visible?<EyeOff size={19}/>:<Eye size={19}/>}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
          <div className="pg-auth-help">
            {demo?<span>Sample account only</span>:<span/>}
            {demo?<button type="button" onClick={()=>setLocalError('Password recovery uses the real Supabase account flow in your existing project.')}>Forgot password?</button>:<a href={forgotHref}>Forgot password?</a>}
          </div>
          <AnimatePresence>
            {activeError&&(
              <motion.p
                key={activeError}
                className="pg-error"
                role="alert"
                initial={{ opacity: 0, y: -6, x: -4 }}
                animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0] }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.32, ease: EASE_OUT_SNAPPY }}
              >
                {activeError}
              </motion.p>
            )}
          </AnimatePresence>
          {demo?<a className="pg-button pg-button-primary pg-auth-submit" href={demoHref}>Explore demo dashboard <ArrowRight size={21}/></a>:<PlaygroundButton type="submit" className="pg-auth-submit" disabled={loading||!onSignIn}>{loading?<><LoaderCircle className="pg-spin" size={20}/> Logging in…</>:<>Log in <ArrowRight size={21}/></>}</PlaygroundButton>}
          {!demo&&!onSignIn&&<p className="pg-error">Authentication is not connected.</p>}
        </motion.form>
        {providers.length>0&&!demo&&<><div className="pg-auth-divider"><span/>or continue with<span/></div><div className="pg-providers">{providers.map(([fn,label,letter])=><PlaygroundButton variant="outline" key={label} disabled={loading} onClick={async()=>{setPending(true);setLocalError('');try{await fn()}catch(err){setLocalError(err instanceof Error?err.message:'Could not sign in.')}finally{setPending(false)}}}>{letter?<b className="pg-google">G</b>:<GitBranch size={21}/>} {label}</PlaygroundButton>)}</div></>}
        <motion.p variants={fadeUpItem} className="pg-auth-footer" id="signup-note">New to TaskFlow? {demo?<button type="button" onClick={()=>setLocalError('Connect your existing registration route to create an account.')}>Create an account</button>:<a href={registerHref}>Create an account</a>}</motion.p>
      </motion.div>
      <div className="pg-auth-bottom">TaskFlow · Make space for your best work.</div>
    </main>
  </div>;
}
