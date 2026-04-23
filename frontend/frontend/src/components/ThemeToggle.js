import { useTheme } from "../context/ThemeContext";

const OPTIONS = [
  { value: "light", icon: "☀️", label: "Light" },
  { value: "dark",  icon: "🌙", label: "Dark"  },
  { value: "auto",  icon: "⚙️", label: "Auto"  },
];

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="theme-toggle">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          className={`theme-btn${theme === o.value ? " active" : ""}`}
          onClick={() => setTheme(o.value)}
          title={o.label}
        >
          <span>{o.icon}</span>
          <span className="theme-label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
