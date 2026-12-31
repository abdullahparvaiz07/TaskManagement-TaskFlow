import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutDashboard, ListTodo, Folder, Users, CalendarDays, Columns3, ChartNoAxesColumn, Bell, ChevronDown, ChevronsUpDown, Search, ArrowRight, Check, Circle, Calendar, Plus, Menu, X, ClipboardCheck, Star, LogOut, Settings, UserRound, ArrowUpRight, CheckSquare, WandSparkles } from 'lucide-react';
import { PlaygroundLogo, PlaygroundArt, PlaygroundButton, PlaygroundThemeSwitcher } from './PlaygroundUI.jsx';
import { usePlaygroundTheme } from './usePlaygroundTheme.js';
import { AnimatedCounter, SplitTextReveal } from '../common/MotionPrimitives.jsx';
import { EASE_OUT_SNAPPY, SPRING_BOUNCY, SPRING_TACTILE, fadeUpItem, scalePopItem, staggerContainer, tabPanelVariants } from '../../utils/motionConfig.js';

const dashboardNavigation = [
  ['Dashboard','/app/dashboard',LayoutDashboard],['My Tasks','/app/tasks',ListTodo],['Projects','/app/projects',Folder],['Teams','/app/teams',Users],['Calendar','/app/calendar',CalendarDays],['Kanban','/app/kanban',Columns3],['Analytics','/app/analytics',ChartNoAxesColumn],
];
const localDateKey = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const offsetDay = n => {const d=new Date();d.setDate(d.getDate()+n);return localDateKey(d)};
const completed = task => String(task.status).toLowerCase().replaceAll(' ','_')==='completed';
const inProgress = task => String(task.status).toLowerCase().replaceAll(' ','_')==='in_progress';
const dueOf = t => t.dueDate ?? t.due_date ?? t.due ?? '';
const projectIdOf = t => t.projectId ?? t.project_id;
const percent = (n,total) => total?Math.round(100*n/total):0;
const dayLabel = date=>date===offsetDay(0)?'Today':date===offsetDay(1)?'Tomorrow':date?new Intl.DateTimeFormat('en',{month:'short',day:'numeric'}).format(new Date(date.slice(0,10)+'T12:00:00')):'No date';
const firstName=name=>String(name||'there').trim().split(/\s+/)[0];
const projectName=p=>p.name||p.title||'Untitled project';
const initials=name=>String(name||'TF').split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const colors=['coral','green','yellow','blue'];
const activeClass=(isActive)=>isActive?' pg-active':'';

function Card({title,action,children,className='',id}) {
  return <motion.section
    variants={fadeUpItem}
    className={'pg-panel '+className}
    id={id}
  ><div className="pg-panel-heading"><h2>{title}</h2>{action}</div>{children}</motion.section>;
}
function Metric({label,value,icon:Icon,color}) {
  return <motion.div
    variants={scalePopItem}
    whileHover={{ y: -3, transition: SPRING_TACTILE }}
    className={'pg-metric pg-'+color}
  >
    <div className="pg-metric-icon"><Icon size={23} strokeWidth={2.3}/></div>
    <div><span>{label}</span><strong><AnimatedCounter value={value}/></strong></div>
  </motion.div>;
}
function ProgressRing({value,done,total}) {
  return <div className="pg-ring-wrap"><div className="pg-ring" style={{'--pg-progress':value+'%'}} role="img" aria-label={value+' percent of tasks completed'}><span><strong><AnimatedCounter value={value} suffix="%"/></strong><small>complete</small></span></div><p>{done} of {total} tasks completed</p></div>;
}
function TaskRow({task,project,onToggle,onOpen,pending}) {
  const done=completed(task);
  return <motion.div
    layout
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, x: -12 }}
    transition={{ duration: 0.34, ease: EASE_OUT_SNAPPY }}
    className={'pg-task-row'+(done?' pg-done':'')}
  >
    <button type="button" className="pg-task-check" role="checkbox" aria-checked={done} aria-label={(done?'Reopen ':'Complete ')+task.title} disabled={pending||!onToggle} onClick={()=>onToggle?.(task)}>
      <AnimatePresence>
        {done&&(
          <motion.span
            initial={{ scale: 0.3, rotate: -25 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={SPRING_BOUNCY}
            style={{ display: 'inline-flex' }}
          >
            <Check size={15} strokeWidth={3}/>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
    {onOpen?<button type="button" className="pg-task-name" onClick={()=>onOpen(task)}>{task.title}</button>:<span className="pg-task-name">{task.title}</span>}
    <span className="pg-task-tag">{project?projectName(project):task.projectName||'Personal'}</span>
    <span className={'pg-task-date'+(!done&&dueOf(task)&&dueOf(task)<offsetDay(0)?' pg-overdue':'')}><Calendar size={14}/>{dayLabel(dueOf(task))}</span>
  </motion.div>;
}
function WeekChart({tasks,shift,setShift}) {
  const [now]=useState(()=>new Date());
  const monday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(now.getDay()+6)%7+shift*7);
  const days=Array.from({length:7},(_,i)=>{const date=new Date(monday);date.setDate(monday.getDate()+i);const key=localDateKey(date);return {date,key,label:new Intl.DateTimeFormat('en',{weekday:'short'}).format(date),count:tasks.filter(t=>dueOf(t)===key).length};});
  const max=Math.max(4,...days.map(d=>d.count));
  const monthDay=d=>new Intl.DateTimeFormat('en',{month:'short',day:'numeric'}).format(d);
  return <><div className="pg-chart-sub"><p>Tasks due · {monthDay(days[0].date)} – {monthDay(days[6].date)}</p><div className="pg-week-controls"><button type="button" onClick={()=>setShift(s=>s-1)} aria-label="Previous week">←</button><button type="button" onClick={()=>setShift(0)} disabled={shift===0}>This week</button><button type="button" onClick={()=>setShift(s=>s+1)} aria-label="Next week">→</button></div></div><div className="pg-chart" role="list" aria-label="Number of tasks due each day">{days.map((d,idx)=><div className="pg-chart-day" key={d.key} role="listitem" aria-label={d.label+': '+d.count+' tasks'}><div className="pg-chart-track"><motion.div className={'pg-chart-bar'+(d.key===offsetDay(0)?' pg-chart-today':'')} initial={{ height: '4%' }} animate={{ height: Math.max(3,100*d.count/max)+'%' }} transition={{ duration: 0.8, delay: idx * 0.06, ease: EASE_OUT_SNAPPY }}><span>{d.count}</span></motion.div></div><small>{d.label}</small></div>)}</div></>;
}

/**
 * Standalone shell. All routes, workspace, notification and account actions are supplied by the host.
 * Keep AppLayout and its authorization logic when integrating; use CreativeDashboardContent alone.
 */
export function CreativeDashboardShell({children, userName, workspaceName='Personal Workspace', workspaces=[], activeWorkspaceId, onWorkspaceChange, homeHref='/', links=dashboardNavigation, activeRoute='/app/dashboard', onNavigate, onSignOut, onNotifications, unreadCount=0, onSearch, onNewTask, themePreference, onThemeChange, demo=false, projects=[]}) {
  const theme=usePlaygroundTheme(themePreference,onThemeChange);
  const [mobile,setMobile]=useState(false);
  const [menu,setMenu]=useState('');
  const [query,setQuery]=useState('');
  const searchRef=useRef(null);
  useEffect(()=>{const handler=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&onSearch){e.preventDefault();searchRef.current?.focus()}if(e.key==='Escape'){setMenu('');setMobile(false)}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[onSearch]);
  const go = (e,href) => {if(onNavigate){e.preventDefault();onNavigate(href)}setMobile(false);setMenu('')};
  const search = e => {setQuery(e.target.value);onSearch?.(e.target.value)};
  return <div className={'pg-root pg-dashboard-shell'+(theme.dark?' pg-dark':'')}>
    <a href="#pg-dashboard-main" className="pg-skip">Skip to dashboard</a>
    {mobile&&<button className="pg-mobile-overlay" type="button" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
    <aside className={'pg-sidebar'+(mobile?' pg-sidebar-open':'')}>
      <div className="pg-sidebar-brand"><PlaygroundLogo href={homeHref}/><button type="button" className="pg-mobile-close" aria-label="Close navigation" onClick={()=>setMobile(false)}><X/></button></div>
      <div className="pg-workspace"><span className="pg-workspace-avatar">W</span><div><small>Workspace</small>{workspaces.length&&onWorkspaceChange?<select aria-label="Current workspace" value={activeWorkspaceId} onChange={e=>onWorkspaceChange(e.target.value)}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>:<strong>{workspaceName}</strong>}</div>{workspaces.length>0&&onWorkspaceChange&&<ChevronsUpDown size={16}/>}</div>
      <nav className="pg-sidebar-nav" aria-label="Workspace navigation">{links.map(([label,path,Icon])=><a key={path} href={path} className={activeClass(activeRoute===path)} aria-current={activeRoute===path?'page':undefined} onClick={e=>go(e,path)}><Icon size={19} strokeWidth={2.15}/><span>{label}</span></a>)}</nav>
      {!!projects.length&&<div className="pg-sidebar-projects"><div><Star size={17}/> <strong>Projects</strong></div>{projects.slice(0,4).map(p=><a key={p.id} href="/app/projects" onClick={e=>go(e,'/app/projects')}><Folder size={17}/>{projectName(p)}</a>)}</div>}
      <div className="pg-sidebar-bottom"><div className="pg-sidebar-note"><WandSparkles size={29}/><strong>Make it happen.</strong><p>One task at a time is still progress.</p></div><a className="pg-sidebar-settings" href="/app/settings" onClick={e=>go(e,'/app/settings')}><Settings size={18}/> Settings</a></div>
    </aside>
    <div className="pg-workspace-main">
      <header className="pg-topbar"><button type="button" className="pg-icon-btn pg-mobile-toggle" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu/></button>
        {onSearch&&<div className="pg-search"><Search size={19}/><input ref={searchRef} aria-label="Search tasks and projects" value={query} onChange={search} placeholder="Search tasks, projects..."/>{query?<button type="button" aria-label="Clear search" onClick={()=>{setQuery('');onSearch('')}}><X size={17}/></button>:<kbd>Ctrl K</kbd>}</div>}
        <div className="pg-top-actions">
          {onNewTask&&<PlaygroundButton className="pg-top-new" onClick={onNewTask}><Plus size={19}/> <span>New task</span></PlaygroundButton>}
          <PlaygroundThemeSwitcher {...theme}/>
          {onNotifications&&<button className="pg-icon-btn pg-bell" type="button" aria-label={'Notifications'+(unreadCount?' ('+unreadCount+' unread)':'')} onClick={onNotifications}><Bell size={22}/>{unreadCount>0&&<i/>}</button>}
          <div className="pg-account"><button className="pg-account-button" type="button" onClick={()=>setMenu(m=>m==='account'?'':'account')} aria-expanded={menu==='account'} aria-label="Account menu"><span className="pg-avatar">{initials(userName)}</span><ChevronDown size={17}/></button>{menu==='account'&&<div className="pg-account-menu"><strong>{userName||'Your account'}</strong><a href="/app/profile" onClick={e=>go(e,'/app/profile')}><UserRound size={17}/> Profile</a><a href="/app/settings" onClick={e=>go(e,'/app/settings')}><Settings size={17}/> Settings</a>{onSignOut&&<button type="button" onClick={()=>{setMenu('');onSignOut()}}><LogOut size={17}/> {demo?'Exit preview':'Sign out'}</button>}</div>}</div>
        </div>
      </header>
      <main className="pg-dashboard-main" id="pg-dashboard-main">{demo&&<div className="pg-demo-line"><span>Demo workspace · sample data only</span><a href={homeHref}>Back to landing <ArrowUpRight size={14}/></a></div>}{children}</main>
    </div>
  </div>;
}

/**
 * Content-only version for mounting in the real AppLayout. Pass complete scoped tasks
 * (not limited page results) and real projects. Handles loading/error/empty explicitly.
 * Mutations are callbacks; does not persist or invent data.
 */
export function CreativeDashboardContent({userName, tasks=[], projects=[], search='', loading=false, error='', onRetry, onToggleTask, onOpenTask, onNewTask, onNewProject, onOpenProject, onViewTasks, onViewProjects}) {
  const [tab,setTab]=useState('Today');
  const [shift,setShift]=useState(0);
  const [pending,setPending]=useState(new Set());
  const [message,setMessage]=useState('');
  const today=offsetDay(0);
  const done=tasks.filter(completed).length;
  const progress=percent(done,tasks.length);
  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return tasks.filter(t=>(tab==='Completed'?completed(t):tab==='Upcoming'?!completed(t)&&dueOf(t)>today:dueOf(t)===today)&&(!q||(t.title||'').toLowerCase().includes(q)||String(t.projectName||projects.find(p=>p.id===projectIdOf(t))?.name||'').toLowerCase().includes(q)));
  },[tasks,tab,search,today,projects]);
  const relevantProjects=projects.filter(p=>!search.trim()||projectName(p).toLowerCase().includes(search.trim().toLowerCase()));
  const [hour]=useState(()=>new Date().getHours());
  const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  async function toggle(task){
    if(pending.has(task.id))return;
    setPending(prev=>new Set([...prev,task.id]));setMessage('');
    try{await onToggleTask?.(task,!completed(task));}
    catch(err){setMessage(err instanceof Error?err.message:'Unable to update task. Please try again.');}
    finally{setPending(prev=>{const next=new Set(prev);next.delete(task.id);return next;})}
  }
  if(loading)return <div className="pg-content pg-state" aria-busy="true"><h1>Loading your workspace…</h1><div className="pg-skeleton tf-shimmer"/><div className="pg-skeleton tf-shimmer"/></div>;
  if(error)return <div className="pg-content pg-state" role="alert"><h1>Couldn't load your workspace.</h1><p>{error}</p>{onRetry&&<PlaygroundButton onClick={onRetry}>Try again</PlaygroundButton>}</div>;
  return <motion.div className="pg-content" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.56, ease: EASE_OUT_SNAPPY }}>
    <section className="pg-greeting">
      <div>
        <h1>
          <SplitTextReveal text={`${greeting}, ${firstName(userName)}!`} trigger="mount" stagger={0.09} />{' '}
          <span className="pg-wave pg-wave-animate" aria-hidden="true">✋</span>
        </h1>
        <p>Here's what's happening with your work today.</p>
        <motion.div className="pg-metrics" variants={staggerContainer(0.11, 0.1)} initial="hidden" animate="visible">
          {[[CheckSquare,'Total tasks',tasks.length,'coral'],[Check,'Completed',done,'green'],[Circle,'In progress',tasks.filter(inProgress).length,'yellow'],[Calendar,'Overdue',tasks.filter(t=>!completed(t)&&dueOf(t)&&dueOf(t)<today).length,'blue']].map(([Icon,label,value,color])=><Metric key={label} label={label} value={value} icon={Icon} color={color}/>)}
        </motion.div>
      </div>
      <motion.div
        className="pg-greeting-art"
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.78, delay: 0.22, ease: EASE_OUT_SNAPPY }}
      >
        <div/>
        <PlaygroundArt kind="hero" className="pg-art-float"/>
        <span aria-hidden="true">✳</span>
      </motion.div>
    </section>
    {message&&<p role="alert" className="pg-error">{message}</p>}
    <motion.div className="pg-dashboard-grid" variants={staggerContainer(0.12, 0.16)} initial="hidden" animate="visible">
      <Card title="My Tasks" className="pg-task-panel" id="pg-my-tasks" action={onNewTask&&<PlaygroundButton variant="yellow" onClick={onNewTask}><Plus size={15}/> Add task</PlaygroundButton>}>
        <div className="pg-task-tabs" aria-label="Task filters">{['Today','Upcoming','Completed'].map(label=><button key={label} type="button" aria-pressed={tab===label} className={activeClass(tab===label)} onClick={()=>setTab(label)}>{label}</button>)}</div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} variants={tabPanelVariants} initial="initial" animate="animate" exit="exit" className="pg-task-list">
            {filtered.slice(0,5).map(task=><TaskRow key={task.id} task={task} project={projects.find(p=>p.id===projectIdOf(task))} onToggle={onToggleTask?toggle:null} onOpen={onOpenTask} pending={pending.has(task.id)}/>)}
            {!filtered.length&&<div className="pg-empty"><ClipboardCheck size={25}/><p>{search?'No matching tasks.':'No tasks in this view.'}</p>{onNewTask&&<button type="button" onClick={onNewTask}>Add a task</button>}</div>}
          </motion.div>
        </AnimatePresence>
        {onViewTasks&&<button type="button" className="pg-text-link" onClick={onViewTasks}>View all tasks {filtered.length>5?'('+filtered.length+')':''} <ArrowRight size={17}/></button>}
      </Card>
      <Card title="Overall Progress" className="pg-progress-panel"><ProgressRing value={progress} done={done} total={tasks.length}/></Card>
      <Card title="My Projects" className="pg-project-panel" id="pg-my-projects" action={onNewProject&&<PlaygroundButton variant="outline" onClick={onNewProject}><Plus size={15}/> New project</PlaygroundButton>}>
        <div className="pg-project-list">{relevantProjects.slice(0,4).map((p,i)=>{const pt=tasks.filter(t=>projectIdOf(t)===p.id);const value=percent(pt.filter(completed).length,pt.length);return <div className="pg-project-row" key={p.id}><Folder size={22} fill={'var(--pg-'+colors[i%4]+')'} strokeWidth={1.8}/>{onOpenProject?<button type="button" className="pg-project-name" onClick={()=>onOpenProject(p)}>{projectName(p)}</button>:<span className="pg-project-name">{projectName(p)}</span>}<div className="pg-progress-track" aria-label={value+'% complete'}><motion.div initial={{ width: 0 }} animate={{ width: value+'%' }} transition={{ duration: 0.95, ease: EASE_OUT_SNAPPY }} style={{background:'var(--pg-'+colors[(i+1)%4]+')'}}/></div><span className="pg-project-percent">{value}%</span></div>})}{!relevantProjects.length&&<div className="pg-empty"><Folder size={25}/><p>{search?'No matching projects.':'No projects yet.'}</p>{onNewProject&&<button type="button" onClick={onNewProject}>Create a project</button>}</div>}</div>
        {onViewProjects&&<button className="pg-text-link" type="button" onClick={onViewProjects}>View all projects <ArrowRight size={17}/></button>}
      </Card>
      <Card title={<><ChartNoAxesColumn size={25} className="pg-chart-icon"/> This Week</>} className="pg-week-panel"><WeekChart tasks={tasks} shift={shift} setShift={setShift}/></Card>
      <motion.section variants={fadeUpItem} className="pg-motivation"><div className="pg-motivation-art"><span/><ClipboardCheck size={100} strokeWidth={1.65}/><i aria-hidden="true">✳</i></div><div><h2><SplitTextReveal text={progress===100&&tasks.length?'You did it!':'Stay on track this week.'} /></h2><div className="pg-underline pg-underline-reveal"/><p>{tasks.length?<>You're {progress}% done with your tasks. {progress===100?'Enjoy a well-earned break.':'Keep the momentum going!'}</>:'Start with one small task. Build momentum from there.'}</p></div></motion.section>
    </motion.div>
  </motion.div>;
}
export default function CreativeDashboard(props) {
  return <CreativeDashboardShell {...props}><CreativeDashboardContent {...props}/></CreativeDashboardShell>;
}
