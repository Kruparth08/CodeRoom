export default function PanelHeader({ icon: Icon, title, badge, actions }) {
  return (
    <div className="panel-header">
      <div className="panel-header-title">
        {Icon && <Icon size={14} className="panel-header-icon" />}
        <span>{title}</span>
        {badge}
      </div>
      {actions && <div className="panel-header-actions">{actions}</div>}
    </div>
  );
}
