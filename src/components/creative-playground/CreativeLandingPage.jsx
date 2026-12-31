import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  LayoutDashboard, ListTodo, Folder, Users, CalendarDays, ChartNoAxesColumn, Bell,
  ArrowRight, Play, Check, ChevronLeft, ChevronRight, Sun, Moon, Menu, X,
  Plus, Columns3, CircleCheck, ClipboardList, Rocket, GripVertical,
  CheckSquare, PanelTop, Monitor
} from 'lucide-react';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/inter';
import './landing.css';
import {
  EASE_OUT_SNAPPY,
  SPRING_TACTILE,
  VIEWPORT_ONCE,
  fadeUpItem,
  scalePopItem,
  staggerContainer,
  tabPanelVariants,
} from '../../utils/motionConfig';
import { AnimatedCounter, SplitTextReveal } from '../common/MotionPrimitives';

const statuses = ['To Do', 'In Progress', 'Completed'];
const today = new Date();
const dateKey = (date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const dayOffset = (amount) => {const date = new Date(today); date.setDate(date.getDate()+amount); return dateKey(date);};
const demoTasks = [
  { id: 1, title:'Finalize dashboard layout', status:'To Do', priority:'High', due:dayOffset(0), project:'Personal' },
  { id: 2, title:'Review team comments', status:'Completed', priority:'Medium', due:dayOffset(0), project:'Website redesign' },
  { id: 3, title:'Prepare sprint demo', status:'In Progress', priority:'Medium', due:dayOffset(1), project:'Personal' },
  { id: 4, title:'Design landing page', status:'In Progress', priority:'High', due:dayOffset(3), project:'Website redesign' },
  { id: 5, title:'Update project plan', status:'To Do', priority:'Medium', due:dayOffset(5), project:'Personal' },
  { id: 6, title:'Write project documentation', status:'Completed', priority:'Low', due:dayOffset(-2), project:'Personal' },
  { id: 7, title:'Test mobile layout', status:'In Progress', priority:'High', due:dayOffset(2), project:'Website redesign' },
  { id: 8, title:'Organize design assets', status:'In Progress', priority:'Low', due:dayOffset(4), project:'Personal' },
  ...['Set project goals','Create wireframes','Build design system','Configure database','Set up navigation','Create task forms','Setup authentication','Prepare user flows','Write onboarding copy','Review typography','Build profile page','Create team workspace','Test form validation','Set up project folders','Review accessibility','Create icons'].map((title,i)=>({id:i+9,title,status:'Completed',priority:i%2?'Low':'Medium',due:dayOffset(-i-1),project:i%3?'Website redesign':'Personal'}))
];
const icons = {Dashboard:LayoutDashboard, Kanban:Columns3, Calendar:CalendarDays, Analytics:ChartNoAxesColumn};
const fmtDate = (key) => key ? new Intl.DateTimeFormat('en',{month:'short',day:'numeric'}).format(new Date(key+'T12:00:00')) : 'No date';
const dueLabel = (key) => key === dayOffset(0) ? 'Today' : key === dayOffset(1) ? 'Tomorrow' : fmtDate(key);
const percent = (n,total) => total ? Math.round(n/total*100) : 0;
const countBy = (tasks,status) => tasks.filter(task=>task.status===status).length;

function Logo(){return <span className="tf-logo"><span className="tf-logo-mark" aria-hidden="true"><i/><i/></span><span>TaskFlow</span></span>}
function CheckIcon({done=false}){return <span className={'tf-check'+(done?' tf-checked':'')} aria-hidden="true">{done && <Check size={14} strokeWidth={3}/>}</span>}
function Artwork({kind,className=''}){return <div className={'tf-art tf-art-'+kind+' '+className} aria-hidden="true" />}
function Pill({children,color='yellow'}){return <span className={'tf-pill tf-'+color}>{children}</span>}
function Button({children,variant='primary',className='',...props}){return <button type="button" className={'tf-btn tf-btn-'+variant+' '+className} {...props}>{children}</button>}
function ProgressRing({value}){
  const reduced = useReducedMotion();
  const ringRef = useRef(null);
  const inView = useInView(ringRef, { once: true, amount: 0.25 });
  const initialPct = reduced ? value : 0;
  const mv = useMotionValue(initialPct);
  const springPct = useSpring(mv, { stiffness: 55, damping: 18, mass: 1.0 });
  const [pct, setPct] = useState(initialPct);

  useEffect(() => {
    if (reduced) {
      Promise.resolve().then(() => setPct(value));
      return;
    }
    if (!inView) return;
    mv.set(value);
  }, [value, reduced, inView, mv]);

  useEffect(() => {
    if (reduced) return undefined;
    return springPct.on('change', (latest) => {
      setPct(Math.max(0, Math.min(100, Math.round(latest))));
    });
  }, [springPct, reduced]);

  return (
    <div
      ref={ringRef}
      className="tf-ring"
      style={{ '--progress': pct + '%' }}
      aria-label={value + ' percent complete'}
    >
      <span>{pct}%</span>
    </div>
  );
}
function MetricCards({tasks,compact=false}){
  const cards=[['Total Tasks',tasks.length,'blue'],['Completed',countBy(tasks,'Completed'),'green'],['In Progress',countBy(tasks,'In Progress'),'yellow'],['To Do',countBy(tasks,'To Do'),'coral']];
  return <div className={'tf-metrics'+(compact?' compact':'')}>{cards.map(([name,value,color])=><div key={name} className={'tf-metric tf-'+color}><span>{name}</span><strong><AnimatedCounter value={value} fromZero />{name==='Completed' && <CircleCheck size={compact?15:21} fill="none"/>}</strong></div>)}</div>
}
function TaskRow({task,onToggle,priority=false}) {
  const done=task.status==='Completed';
  return <button type="button" className={'tf-task-row'+(done?' is-done':'')} onClick={()=>onToggle(task.id)} aria-label={(done?'Reopen ':'Complete ')+task.title}><CheckIcon done={done}/><span className="tf-task-title">{task.title}</span><Pill color={done?'green':priority?(task.priority==='High'?'coral':task.priority==='Medium'?'yellow':'blue'):(task.due===dayOffset(0)?'coral':'yellow')}>{done?'Done':priority?task.priority:dueLabel(task.due)}</Pill></button>
}
function DashboardPreview({tasks,onToggle,compact=false}) {
  const completed=countBy(tasks,'Completed');
  const focus=tasks.slice(0,3);
  return <div className={'tf-dashboard-preview'+(compact?' compact':'')}>
    <MetricCards tasks={tasks} compact={compact}/>
    <div className="tf-dashboard-bottom"><div className="tf-focus"><h4>Today's focus</h4><div className="tf-task-list">{focus.map(task=><TaskRow key={task.id} task={task} onToggle={onToggle}/>)}</div></div><div className="tf-progress"><h4>Overall progress</h4><ProgressRing value={percent(completed,tasks.length)}/></div></div>
  </div>
}
function HeroPreview({tasks,onToggle,onExplore}) {
  return <motion.div
    className="tf-hero-artwork"
    initial={{ opacity: 0, y: 28, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.88, delay: 0.28, ease: EASE_OUT_SNAPPY }}
  >
    <div className="tf-blue-blob"/>
    <div className="tf-window">
      <div className="tf-window-bar"><span className="tf-window-dots"><i/><i/><i/></span><span>TaskFlow workspace</span><PanelTop size={13}/></div>
      <div className="tf-window-body"><aside className="tf-mini-sidebar"><Logo/>{[[LayoutDashboard,'Dashboard'],[ListTodo,'My Tasks'],[Folder,'Projects'],[Users,'Teams'],[CalendarDays,'Calendar'],[ChartNoAxesColumn,'Analytics']].map(([Icon,label],i)=><button type="button" key={label} onClick={()=>label==='Teams'?document.getElementById('teams')?.scrollIntoView():label==='Projects'?document.getElementById('personal')?.scrollIntoView():onExplore(label==='Calendar'||label==='Analytics'?label:label==='My Tasks'?'Kanban':'Dashboard')} className={i===0?'active':''}><Icon size={15}/><span>{label}</span></button>)}</aside>
      <div className="tf-mini-content"><div className="tf-mini-heading"><strong>Good morning! <span className="tf-wave">✋</span></strong><Bell size={16}/></div><DashboardPreview tasks={tasks} onToggle={onToggle} compact/></div></div>
    </div>
    <Artwork kind="hero" className="tf-hero-float"/>
  </motion.div>
}
function KanbanPreview({tasks,onMove}) {
  return <div className="tf-kanban-preview">{statuses.map((status,i)=><div className="tf-kanban-column" key={status} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const id=Number(e.dataTransfer.getData('text/plain'));if(id)onMove(id,status);}}><div className={'tf-column-label tf-'+['blue','yellow','green'][i]}><span>{status}</span><strong><AnimatedCounter value={countBy(tasks,status)} fromZero /></strong></div><div className="tf-column-tasks">{tasks.filter(t=>t.status===status).map(t=><div key={t.id} className="tf-kanban-card" draggable onDragStart={e=>e.dataTransfer.setData('text/plain',String(t.id))}><div className="tf-kanban-title"><GripVertical size={14}/><strong>{t.title}</strong></div><Pill color={t.priority==='High'?'coral':t.priority==='Medium'?'yellow':'blue'}>{t.priority}</Pill><label className="tf-sr-only" htmlFor={'status-'+t.id}>Status for {t.title}</label><select id={'status-'+t.id} value={t.status} onChange={e=>onMove(t.id,e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></div>)}{!tasks.some(t=>t.status===status)&&<p className="tf-muted">No tasks here</p>}</div></div>)}</div>
}
function CalendarPreview({tasks,onToggle}){
  const [month,setMonth]=useState(()=>new Date(today.getFullYear(),today.getMonth(),1));
  const [selected,setSelected]=useState(dateKey(today));
  const start = new Date(month.getFullYear(),month.getMonth(),1); start.setDate(1-(start.getDay()+6)%7);
  const days=Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
  function shift(n){setMonth(m=>new Date(m.getFullYear(),m.getMonth()+n,1));}
  return <div className="tf-calendar-preview"><div className="tf-calendar-header"><strong>{new Intl.DateTimeFormat('en',{month:'long',year:'numeric'}).format(month)}</strong><div><button type="button" aria-label="Previous month" onClick={()=>shift(-1)}><ChevronLeft size={17}/></button><button type="button" onClick={()=>{setMonth(new Date(today.getFullYear(),today.getMonth(),1));setSelected(dateKey(today));}}>Today</button><button type="button" aria-label="Next month" onClick={()=>shift(1)}><ChevronRight size={17}/></button></div></div><div className="tf-calendar-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(s=><span className="tf-weekday" key={s}>{s}</span>)}{days.map(d=>{const key=dateKey(d);const dayTasks=tasks.filter(t=>t.due===key);return <button type="button" key={key} onClick={()=>setSelected(key)} className={'tf-day'+(d.getMonth()!==month.getMonth()?' outside':'')+(selected===key?' selected':'')} aria-label={fmtDate(key)+', '+dayTasks.length+' tasks'}><span>{d.getDate()}</span>{dayTasks.length>0&&<i className={dayTasks.every(t=>t.status==='Completed')?'done':''}>{dayTasks.length}</i>}</button>})}</div><div className="tf-calendar-agenda"><h4>{fmtDate(selected)}</h4>{tasks.filter(t=>t.due===selected).map(t=><TaskRow key={t.id} task={t} onToggle={onToggle}/>)}{!tasks.some(t=>t.due===selected)&&<p className="tf-muted">No tasks due on this date.</p>}</div></div>
}
function AnalyticsPreview({tasks}){
  return (
    <div className="tf-analytics-preview">
      <MetricCards tasks={tasks}/>
      <div className="tf-analytics-body">
        <div className="tf-bars">
          <h4>Tasks by priority</h4>
          {['High','Medium','Low'].map((priority,i)=>{
            const n=tasks.filter(t=>t.priority===priority).length;
            const widthPct = percent(n,tasks.length)+'%';
            return (
              <div className="tf-bar-row" key={priority}>
                <span>{priority}</span>
                <div>
                  <motion.i
                    className={'tf-'+['coral','yellow','blue'][i]}
                    initial={{ width: '0%' }}
                    animate={{ width: widthPct }}
                    transition={{ duration: 0.9, delay: 0.12 + i * 0.14, ease: EASE_OUT_SNAPPY }}
                  />
                </div>
                <b><AnimatedCounter value={n} fromZero /></b>
              </div>
            );
          })}
        </div>
        <div className="tf-progress">
          <h4>Completion rate</h4>
          <ProgressRing value={percent(countBy(tasks,'Completed'),tasks.length)}/>
        </div>
      </div>
    </div>
  );
}
function Preview({tasks,view,setView,onToggle,onMove,onReset}){
  return <motion.section
    className="tf-section tf-preview-section"
    id="product"
    initial={{ opacity: 0, y: 28 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={VIEWPORT_ONCE}
    transition={{ duration: 0.78, ease: EASE_OUT_SNAPPY }}
  >
    <div className="tf-section-label">Interactive preview</div>
    <div className="tf-preview-heading"><h2><SplitTextReveal text="See your workspace in action" /><span className="tf-dot">.</span></h2><button className="tf-text-btn" onClick={onReset} type="button">Reset sample data</button></div>
    <div className="tf-tabs" role="tablist" aria-label="Product preview views">{Object.entries(icons).map(([label,Icon])=><button type="button" role="tab" aria-selected={view===label} aria-controls="tf-preview-panel" id={'tf-tab-'+label} key={label} className={view===label?'active':''} onClick={()=>setView(label)} onKeyDown={event=>{const views=Object.keys(icons);const current=views.indexOf(label);if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=views[event.key==='Home'?0:event.key==='End'?views.length-1:(current+(event.key==='ArrowRight'?1:-1)+views.length)%views.length];setView(next);document.getElementById('tf-tab-'+next)?.focus();}}}><Icon size={18}/>{label}</button>)}</div>
    <div className="tf-preview-composition">
      <div className="tf-preview-panel" id="tf-preview-panel" role="tabpanel" aria-labelledby={'tf-tab-'+view}>
        <div className="tf-preview-meta"><span><span className="tf-demo-dot"/> Sample workspace</span><span>Interactive demo</span></div>
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            variants={tabPanelVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {view==='Dashboard'?<DashboardPreview tasks={tasks} onToggle={onToggle}/>:view==='Kanban'?<KanbanPreview tasks={tasks} onMove={onMove}/>:view==='Calendar'?<CalendarPreview tasks={tasks} onToggle={onToggle}/>:<AnalyticsPreview tasks={tasks}/>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="tf-preview-side"><div className="tf-preview-blob"/><Artwork kind="focus" className="tf-hero-float"/></div>
    </div>
    <p className="tf-preview-note">Try checking off a task, changing a status or exploring the calendar. Preview data stays on this page.</p>
  </motion.section>
}
const featureItems=[
  [Columns3,'Kanban Board','Visualize work across To Do, In Progress and Completed.','yellow','Kanban'],
  [CalendarDays,'Calendar','Plan your schedule around real due dates.','blue','Calendar'],
  [Bell,'Notifications','Stay updated on assignments and activity.','coral',null],
  [ChartNoAxesColumn,'Analytics','See completion rates, workload and project progress.','green','Analytics']
];
const steps=[[ClipboardList,'Capture','Add your tasks, ideas and projects.','yellow'],[Folder,'Organize','Set priorities, group work and schedule deadlines.','blue'],[Rocket,'Get things done','Move work forward, collaborate and see progress.','coral']];
function PersonalPreview({tasks,onToggle,onAdd}){
  const [tab,setTab]=useState('Today');
  const [adding,setAdding]=useState(false);
  const [title,setTitle]=useState('');
  const filtered=tasks.filter(t=>t.project==='Personal'&&(tab==='Completed'?t.status==='Completed':tab==='Today'?t.due===dayOffset(0):t.due>dayOffset(0)&&t.status!=='Completed'));
  return <div className="tf-personal-visual"><div className="tf-personal-shape"/><div className="tf-mini-card tf-personal-card">
    <div className="tf-card-top"><h3>My Tasks</h3><button type="button" className="tf-square-icon" aria-label="Add sample personal task" aria-expanded={adding} onClick={()=>setAdding(v=>!v)}><Plus size={19} strokeWidth={3}/></button></div>
    <div className="tf-small-tabs">{['Today','Upcoming','Completed'].map(name=><button type="button" aria-pressed={tab===name} key={name} onClick={()=>setTab(name)} className={tab===name?'active':''}>{name}</button>)}</div>
    <AnimatePresence>
      {adding&&<motion.form initial={{opacity:0,y:-6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:0.16}} className="tf-add-form" onSubmit={event=>{event.preventDefault();if(title.trim()){onAdd(title.trim());setTitle('');setAdding(false);setTab('Today')}}}><input aria-label="Sample task title" placeholder="Add a sample task..." maxLength={100} value={title} onChange={event=>setTitle(event.target.value)} required/><button type="submit">Add</button></motion.form>}
    </AnimatePresence>
    <div className="tf-task-list tf-personal-list">{filtered.map(t=><TaskRow key={t.id} task={t} onToggle={onToggle} priority/>)}{!filtered.length&&<p className="tf-empty-list">No sample tasks in this view.</p>}</div>
  </div></div>
}
function Checklist({items}) {return <ul className="tf-checklist">{items.map(text=><li key={text}><span><Check size={15} strokeWidth={3}/></span>{text}</li>)}</ul>}

function ScrubStepCard({ step, index, progress, reduced }) {
  const [Icon, title, desc, color] = step;
  const start = index * 0.24;
  const end = Math.min(0.96, start + 0.44);
  const y = useTransform(progress, [start, end], [38 + index * 8, 0]);
  const opacity = useTransform(progress, [start, end], [0.28, 1]);
  const scale = useTransform(progress, [start, end], [0.91, 1]);
  const badgeRotate = useTransform(progress, [start, end], [-18, -7]);

  return (
    <motion.article
      style={reduced ? undefined : { y, opacity, scale }}
      className="tf-step-card"
    >
      <motion.span
        className={'tf-step-image tf-' + color}
        style={reduced ? undefined : { rotate: badgeRotate }}
      >
        <Icon size={52} strokeWidth={2.3} />
      </motion.span>
      <div className="tf-step-title">
        <span>{index + 1}</span>
        <h3>{title}</h3>
      </div>
      <p>{desc}</p>
    </motion.article>
  );
}

function HowItWorksSection() {
  const sectionRef = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 85%', 'end 55%'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 26,
    mass: 0.7,
  });
  const headingY = useTransform(smoothProgress, [0, 0.35], [22, 0]);
  const headingOpacity = useTransform(smoothProgress, [0, 0.3], [0.4, 1]);

  return (
    <section ref={sectionRef} className="tf-section tf-how" id="how-it-works">
      <motion.div
        className="tf-how-heading"
        style={reduced ? undefined : { y: headingY, opacity: headingOpacity }}
      >
        <span className="tf-section-label">How it works</span>
        <h2><SplitTextReveal text="Get started in 3 simple steps." /></h2>
        <div className="tf-how-scrub-track" aria-hidden="true">
          <motion.div
            className="tf-how-scrub-fill"
            style={reduced ? { scaleX: 1 } : { scaleX: smoothProgress }}
          />
        </div>
      </motion.div>

      <div className="tf-steps">
        {steps.map((step, i) => (
          <ScrubStepCard
            key={step[1]}
            step={step}
            index={i}
            progress={smoothProgress}
            reduced={reduced}
          />
        ))}
      </div>
    </section>
  );
}

export default function LandingPage({workspaceHref,loginHref,themePreference,onThemeChange}={}){
  const [tasks,setTasks]=useState(()=>demoTasks.map(t=>({...t})));
  const [view,setView]=useState('Dashboard');
  const [menuOpen,setMenuOpen]=useState(false);
  const [localTheme,setLocalTheme]=useState(()=>{try{const saved=localStorage.getItem('taskflow-landing-theme');return ['light','dark','system'].includes(saved)?saved:'system'}catch{return 'system'}});
  const theme=['light','dark','system'].includes(themePreference)?themePreference:localTheme;
  const setTheme=(value)=>{setLocalTheme(value);onThemeChange?.(value);};
  const [systemDark,setSystemDark]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)');const handle=e=>setSystemDark(e.matches);media.addEventListener('change',handle);return()=>media.removeEventListener('change',handle)},[]);
  useEffect(()=>{try{localStorage.setItem('taskflow-landing-theme',theme)}catch{}},[theme]);
  const dark=theme==='dark'||(theme==='system'&&systemDark);
  const toggleTask=id=>setTasks(prev=>prev.map(t=>t.id===id?{...t,status:t.status==='Completed'?'To Do':'Completed'}:t));
  const moveTask=(id,status)=>{if(statuses.includes(status))setTasks(prev=>prev.map(t=>t.id===id?{...t,status}:t))};
  const explore=(next='Dashboard')=>{setView(next);setMenuOpen(false);document.getElementById('product')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});};
  const openWorkspace=()=>workspaceHref?window.location.assign(workspaceHref):explore();
  const addTask=title=>setTasks(prev=>[ {id:Math.max(0,...prev.map(t=>t.id))+1,title,status:'To Do',priority:'Medium',due:dayOffset(0),project:'Personal'},...prev]);
  return <div className={'tf-landing'+(dark?' tf-dark':'')}>
    <a className="tf-skip" href="#tf-main">Skip to content</a>
    <header className="tf-header"><div className="tf-nav-inner"><a href="#top" aria-label="TaskFlow home"><Logo/></a><nav className={menuOpen?'tf-nav-links open':'tf-nav-links'} aria-label="Main navigation"><a href="#product" onClick={()=>setMenuOpen(false)}>Product</a><a href="#features" onClick={()=>setMenuOpen(false)}>Features</a><a href="#how-it-works" onClick={()=>setMenuOpen(false)}>How it works</a>{loginHref&&<a href={loginHref} onClick={()=>setMenuOpen(false)}>Log in</a>}<Button className="tf-mobile-only-cta" onClick={()=>{setMenuOpen(false);openWorkspace();}}>Open workspace <ArrowRight size={16}/></Button></nav><div className="tf-nav-actions"><div className="tf-theme-control" aria-label="Color theme">{[[Sun,'light'],[Moon,'dark'],[Monitor,'system']].map(([Icon,key])=><button type="button" aria-label={key+' theme'} aria-pressed={theme===key} className={theme===key?'active':''} key={key} onClick={()=>setTheme(key)}><Icon size={16}/></button>)}</div><Button onClick={openWorkspace}>Open workspace <ArrowRight size={17}/></Button><button type="button" className="tf-mobile-menu" onClick={()=>setMenuOpen(v=>!v)} aria-expanded={menuOpen} aria-label={menuOpen?'Close navigation':'Open navigation'}>{menuOpen?<X/>:<Menu/>}</button></div></div></header>
    <main id="tf-main">
      <section id="top" className="tf-hero tf-section">
        <motion.div
          className="tf-hero-copy"
          variants={staggerContainer(0.16, 0.08)}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={fadeUpItem} className="tf-kicker tf-kicker-animated">Your work, in flow.</motion.div>
          <h1>
            <SplitTextReveal text="Plan." trigger="mount" delay={0.14} />
            <br />
            <SplitTextReveal text="Collaborate." trigger="mount" delay={0.42} />
            <br />
            <span className="tf-highlight tf-marker-animated">
              <SplitTextReveal text="Get more done." trigger="mount" delay={0.7} stagger={0.14} />
            </span>
          </h1>
          <motion.p variants={fadeUpItem}>A simple, energetic workspace to organize personal tasks, team projects, Kanban boards, and real deadlines — so you can focus on what truly matters.</motion.p>
          <motion.div variants={fadeUpItem} className="tf-hero-actions"><Button onClick={openWorkspace}>Open workspace <ArrowRight size={19}/></Button><Button variant="outline" onClick={()=>explore()}>See it in action <Play size={16}/></Button></motion.div>
        </motion.div>
        <HeroPreview tasks={tasks} onToggle={toggleTask} onExplore={explore}/>
      </section>

      <motion.div
        className="tf-capabilities"
        aria-label="TaskFlow capabilities"
        variants={staggerContainer(0.11, 0.08)}
        initial="hidden"
        whileInView="visible"
        viewport={VIEWPORT_ONCE}
      >
        {[[CheckSquare,'Personal planning','yellow'],[Users,'Team workspaces','coral'],[Columns3,'Kanban drag & drop','blue'],[CalendarDays,'Deadline calendar','yellow'],[ChartNoAxesColumn,'Live analytics','green']].map(([Icon,label,color])=>(
          <motion.a variants={fadeUpItem} href="#features" key={label} className="tf-cap-link"><span className={'tf-cap-icon tf-'+color}><Icon size={25} strokeWidth={2.5}/></span><strong>{label}</strong></motion.a>
        ))}
      </motion.div>

      <Preview tasks={tasks} view={view} setView={setView} onToggle={toggleTask} onMove={moveTask} onReset={()=>setTasks(demoTasks.map(t=>({...t})))}/>

      <motion.section
        className="tf-section tf-personal"
        id="personal"
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT_ONCE}
        transition={{ duration: 0.78, ease: EASE_OUT_SNAPPY }}
      >
        <div className="tf-copy"><span className="tf-section-label">Personal productivity</span><h2><SplitTextReveal text="A space for your" /><br className="tf-desktop-break"/><SplitTextReveal text="best work." delay={0.22} /></h2><p>Capture private tasks, set clear priorities, attach personal projects, and stay ahead of deadlines without workspace clutter.</p><Checklist items={['Organize private tasks','Manage personal projects & progress','Set priorities and real due dates']}/></div>
        <PersonalPreview tasks={tasks} onToggle={toggleTask} onAdd={addTask}/>
      </motion.section>

      <motion.section
        className="tf-section tf-team"
        id="teams"
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT_ONCE}
        transition={{ duration: 0.78, ease: EASE_OUT_SNAPPY }}
      >
        <div className="tf-team-visual"><div className="tf-team-shape"/><div className="tf-mini-card tf-project-card"><div className="tf-card-top"><div className="tf-project-icon"><Folder size={28} fill="#ffdc59"/></div><div><h3>Website Redesign</h3><p>Team project · {tasks.filter(t=>t.project==='Website redesign').length} tasks</p></div></div><div className="tf-avatar-row">{['AP','SL','MK'].map((initial,i)=><span className={'tf-avatar tf-'+['coral','blue','yellow'][i]} key={initial}>{initial}</span>)}<span className="tf-avatar muted">+3</span></div><div className="tf-project-progress"><div><i style={{width:percent(tasks.filter(t=>t.project==='Website redesign'&&t.status==='Completed').length,tasks.filter(t=>t.project==='Website redesign').length)+'%'}}/></div><strong>{percent(tasks.filter(t=>t.project==='Website redesign'&&t.status==='Completed').length,tasks.filter(t=>t.project==='Website redesign').length)}%</strong></div></div></div>
        <div className="tf-copy"><span className="tf-section-label">Team collaboration</span><h2><SplitTextReveal text="Great work" /><br/><SplitTextReveal text="happens together." delay={0.22} /></h2><p>Bring your team, role-based workspaces, projects, assignments, and task comments into one clear, shared space.</p><Checklist items={['Create role-based team workspaces','Assign multiple teammates to tasks','Discuss progress with comments','Keep everyone aligned with alerts']}/></div>
        <Artwork kind="team"/>
      </motion.section>

      <section className="tf-section tf-features" id="features">
        <motion.div
          className="tf-feature-intro"
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.7, ease: EASE_OUT_SNAPPY }}
        >
          <span className="tf-section-label">Features</span>
          <h2><SplitTextReveal text="Everything you need to stay in flow." /></h2>
        </motion.div>
        <motion.div
          className="tf-feature-cards"
          variants={staggerContainer(0.14, 0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
        >
          {featureItems.map(([Icon,title,desc,color,target])=>(
            <motion.article
              variants={scalePopItem}
              whileHover={{ y: -5, transition: SPRING_TACTILE }}
              className={'tf-feature-card tf-'+color}
              key={title}
            >
              <Icon size={37} strokeWidth={2.4}/>
              <h3>{title}</h3>
              <p>{desc}</p>
              {target&&<button type="button" className="tf-feature-link" onClick={()=>explore(target)}>Explore <ArrowRight size={15}/></button>}
            </motion.article>
          ))}
        </motion.div>
      </section>

      <HowItWorksSection />

      <motion.section
        className="tf-cta"
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={VIEWPORT_ONCE}
        transition={{ duration: 0.82, ease: EASE_OUT_SNAPPY }}
      >
        <Artwork kind="relax"/>
        <div className="tf-cta-copy"><h2><SplitTextReveal text="Ready to make" /><br/><SplitTextReveal text="work" delay={0.2} /> <span className="tf-highlight tf-marker-animated"><SplitTextReveal text="flow?" delay={0.36} /></span></h2><p>Create your TaskFlow workspace and turn personal goals and team projects into steady daily progress.</p></div>
        <Button variant="light" onClick={openWorkspace}>Open workspace <ArrowRight size={20}/></Button>
      </motion.section>
    </main>
    <footer className="tf-footer"><div className="tf-footer-main"><div className="tf-footer-brand"><a href="#top"><Logo/></a><p>A personal and team task management workspace that helps you plan, collaborate, and get more done.</p></div><div><h3>Product</h3><a href="#product">Overview</a><a href="#features">Features</a></div><div><h3>Workspaces</h3><a href="#personal">Personal</a><a href="#teams">Team</a></div><div><h3>Get started</h3><a href="#how-it-works">How it works</a>{loginHref?<a href={loginHref}>Log in</a>:<button type="button" onClick={()=>explore()}>Try the preview</button>}</div></div><div className="tf-footer-bottom"><span>© {today.getFullYear()} TaskFlow</span><span>Designed for your best work.</span></div></footer>
  </div>
}
