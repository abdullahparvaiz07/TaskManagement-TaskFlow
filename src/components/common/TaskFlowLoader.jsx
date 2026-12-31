import './taskflow-loader.css'

export function TaskFlowLoader({
  visible = true,
  description = 'Getting things ready...',
}) {
  return (
    <div
      id="taskflowLoader"
      className={`taskflow-loader${visible ? '' : ' is-hidden'}`}
      role="status"
      aria-live="polite"
      aria-hidden={visible ? 'false' : 'true'}
    >
      <div className="logo" aria-hidden="true">
        <div className="logo-mark">
          <div className="stroke stroke-one" />
          <div className="stroke stroke-two" />
        </div>
      </div>

      <p className="loader-title">TaskFlow</p>

      <p className="loader-description">{description}</p>

      <div className="loading-dots" aria-hidden="true">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
      </div>
    </div>
  )
}
