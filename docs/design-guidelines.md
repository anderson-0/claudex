# Design Guidelines

## Aesthetic Direction

- **Style**: Modern, minimalist, developer-focused
- **Mood**: Professional, accessible, non-intrusive
- **Key Characteristics**: Clean lines, high contrast, focus on data visualization, dark/light theme support

## Typography

### Display/Heading Font
- **Family**: System font stack (macOS: SF Pro, Windows: Segoe UI, Linux: Ubuntu)
- **Source**: Native OS font rendering
- **Weights**: 500 (medium), 600 (semibold)

### Font Sizes and Usage
| Size | Weight | Use Case |
|------|--------|----------|
| 18px | 600 | Window titles (Settings) |
| 16px | 600 | Provider names (Popup) |
| 14px | 600 | Section headers, Modal titles |
| 14px | 500 | Provider display name |
| 13px | 400 | Body text, Input fields |
| 13px | 600 | Button labels, Settings rows |
| 12px | 400 | Description text, Metadata |
| 11px | 600 | Section titles (uppercase) |
| 10px | 500 | Tab labels |

### Body Font
- **Family**: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif`
- **Size**: 13px (default)
- **Weights**: 400 (regular), 500 (medium)
- **Line Height**: 1.4 (popup), 1.5 (settings)

## Color Palette

### Settings Window (Dark-First Theme)

#### Light Mode (System Preference)
```css
:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f3f3f3;
  --bg-tertiary: #e8e8e8;
  --text-primary: #1e1e1e;
  --text-secondary: #6e6e6e;
  --accent: #0078d4;         /* Microsoft Blue */
  --accent-hover: #1084d8;
  --success: #34c759;        /* iOS Green */
  --warning: #ff9500;        /* iOS Orange */
  --danger: #ff3b30;         /* iOS Red */
  --border: #d4d4d4;
}
```

#### Dark Mode (Default)
```css
:root {
  --bg-primary: #1e1e1e;
  --bg-secondary: #252526;
  --bg-tertiary: #2d2d30;
  --text-primary: #cccccc;
  --text-secondary: #9d9d9d;
  --accent: #0078d4;
  --accent-hover: #1084d8;
  --success: #34c759;
  --warning: #ff9500;
  --danger: #ff3b30;
  --border: #3c3c3c;
}
```

### Popup Widget (Light-First Theme)

#### Light Mode (Default)
```css
:root {
  --bg-primary: rgba(255, 255, 255, 0.95);
  --bg-secondary: rgba(245, 245, 247, 0.9);
  --bg-tab: rgba(255, 255, 255, 0.8);
  --bg-tab-active: #4F46E5;   /* Indigo */
  --text-primary: #1a1a1a;
  --text-secondary: #6b7280;
  --text-muted: #9ca3af;
  --accent: #4F46E5;
  --success: #22c55e;         /* Green */
  --warning: #f59e0b;         /* Amber */
  --danger: #ef4444;          /* Red */
  --border: rgba(0, 0, 0, 0.08);
  --progress-bg: rgba(0, 0, 0, 0.06);
}
```

#### Dark Mode (System Preference)
```css
@media (prefers-color-scheme: dark) {
  :root {
    --bg-primary: rgba(30, 30, 32, 0.95);
    --bg-secondary: rgba(40, 40, 44, 0.9);
    --bg-tab: rgba(50, 50, 55, 0.8);
    --text-primary: #f3f4f6;
    --text-secondary: #9ca3af;
    --text-muted: #6b7280;
    --border: rgba(255, 255, 255, 0.08);
    --progress-bg: rgba(255, 255, 255, 0.1);
  }
}
```

### Color Usage Rules
| Element | Color | Reasoning |
|---------|-------|-----------|
| Primary buttons | var(--accent) | High contrast, clear CTA |
| Secondary buttons | var(--bg-tertiary) | Subtle, less prominent |
| Success indicators | var(--success) | Green = authenticated/normal |
| Warning indicators | var(--warning) | Orange = caution (70%+ usage) |
| Danger indicators | var(--danger) | Red = critical (90%+ usage) |
| Disabled elements | opacity: 0.5 | Reduce visual weight |

## Spacing System

### Base Unit: 4px
All spacing derives from 4px base unit for consistent rhythm.

### Spacing Scale
```css
4px   - Minimum gaps (icon spacing)
8px   - Tight grouping (button padding)
12px  - Medium gaps (section padding)
16px  - Standard padding (cards, modals)
20px  - Large padding (window edges)
24px  - Extra large (section separation)
```

### Common Patterns
| Component | Padding | Margin |
|-----------|---------|--------|
| Button | 8px 16px | - |
| Input field | 10px 12px | - |
| Card/Item | 12px 16px | 8px bottom |
| Modal | 16px 20px | - |
| Window | 20px all sides | - |
| Section | - | 24px bottom |

## Component Patterns

### Buttons

#### Primary Button (CTA)
```css
background: var(--accent);
color: white;
padding: 8px 16px;
border-radius: 6px;
font-size: 13px;
font-weight: 500;
border: none;
cursor: pointer;
transition: background 0.2s;
```

States:
- Default: Full opacity
- Hover: Darker shade (--accent-hover)
- Disabled: opacity: 0.5, cursor: not-allowed
- Active: Pressed appearance

#### Secondary Button
```css
background: var(--bg-tertiary);
color: var(--text-primary);
border: none;
padding: 8px 16px;
border-radius: 6px;
```

#### Small Button (Compact)
```css
padding: 4px 8px;
font-size: 11px;
```

### Toggles

```css
.toggle {
  position: relative;
  width: 44px;
  height: 24px;
  background: var(--bg-tertiary);
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.toggle.active {
  background: var(--accent);
}

.toggle::after {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  background: white;
  border-radius: 50%;
  transition: transform 0.2s;
}

.toggle.active::after {
  transform: translateX(20px);
}
```

### Progress Bars

#### Settings Window (6px height)
```css
.usage-bar {
  width: 6px;
  height: 24px;
  background: var(--bg-tertiary);
  border-radius: 3px;
  overflow: hidden;
}

.usage-bar-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--success);
  border-radius: 3px;
  transition: height 0.3s;
}

.usage-bar-fill.warning {
  background: var(--warning);
}

.usage-bar-fill.danger {
  background: var(--danger);
}
```

#### Popup Widget (3px height with gradient)
```css
.progress-bar {
  height: 6px;
  background: var(--progress-bg);
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill.green {
  background: linear-gradient(90deg, #22c55e, #16a34a);
}

.progress-fill.yellow {
  background: linear-gradient(90deg, #f59e0b, #d97706);
}

.progress-fill.red {
  background: linear-gradient(90deg, #ef4444, #dc2626);
}
```

### Input Fields

```css
input, select {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  color: var(--text-primary);
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

input:focus, select:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px rgba(var(--accent-rgb), 0.1);
}

input:disabled, select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

### Modals

```css
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: var(--bg-primary);
  border-radius: 12px;
  width: 400px;
  max-width: 90%;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.modal-body {
  padding: 20px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 20px;
  border-top: 1px solid var(--border);
  background: var(--bg-secondary);
}
```

### Cards/Rows

```css
.provider-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
  border: 1px solid var(--border);
  margin-bottom: 8px;
}

.provider-item:hover {
  background: var(--bg-tertiary);
  border-color: var(--accent);
}
```

### Tabs

```css
.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--bg-tab);
  cursor: pointer;
  transition: all 0.15s ease;
  min-width: 56px;
}

.tab:hover {
  background: rgba(79, 70, 229, 0.1);
}

.tab.active {
  background: var(--bg-tab-active);
  color: white;
}

.tab-indicator {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 32px;
  height: 3px;
  border-radius: 2px;
  background: var(--progress-bg);
  overflow: hidden;
}

.tab-indicator-fill {
  height: 100%;
  background: var(--success);
  transition: width 0.3s ease;
}
```

## Animations & Transitions

### Timing
| Action | Duration | Easing |
|--------|----------|--------|
| Color change | 200ms | ease-out |
| Toggle switch | 200ms | ease-out |
| Progress bar | 300ms | ease-out |
| Button hover | 150ms | ease-in-out |
| Modal open | 300ms | ease-out |
| Tab indicator | 300ms | ease-out |

### Keyframe Animations
```css
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.spinner {
  animation: spin 0.8s linear infinite;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    transform: translateY(10px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
```

## Responsive Breakpoints

The app uses fixed-size windows, but within windows:

| Breakpoint | Width | Use |
|-----------|-------|-----|
| Popup | 360px | Primary target |
| Settings | 500px (min) | Secondary target |
| Large | 700px+ | Future expansion |

## Dark/Light Mode Implementation

### CSS Variable Approach
```css
/* Define all colors as CSS variables */
:root {
  --bg-primary: #ffffff;
  --text-primary: #1a1a1a;
  /* ... */
}

/* Override in dark mode */
@media (prefers-color-scheme: dark) {
  :root {
    --bg-primary: #1e1e1e;
    --text-primary: #f3f4f6;
    /* ... */
  }
}

/* Use variables everywhere */
.button {
  background: var(--accent);
  color: white;
}
```

### No Hardcoded Colors
- Never use hex colors directly in component CSS
- Always use CSS variables defined in `:root`
- Allows automatic dark mode switching
- Reduces maintenance (update `:root`, changes everywhere)

## Design Tokens Summary

### Quick Reference
```css
/* Typography */
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', ...;
font-size: 13px;
line-height: 1.4;

/* Colors */
accent: #0078d4 (settings), #4F46E5 (popup);
success: #34c759 / #22c55e;
warning: #ff9500 / #f59e0b;
danger: #ff3b30 / #ef4444;

/* Spacing */
4px, 8px, 12px, 16px, 20px, 24px;

/* Borders */
border-radius: 6px (buttons), 8px (cards), 12px (modals);
border-color: rgba(0, 0, 0, 0.08) light, rgba(255, 255, 255, 0.08) dark;

/* Transitions */
0.2s ease-out (colors);
0.3s ease-out (progress bars);
0.15s ease (hovering);

/* Shadows */
0 4px 20px rgba(0, 0, 0, 0.3) (modals);
0 4px 20px rgba(0, 0, 0, 0.15) (popup);
```

## Implementation Guidelines

### CSS Organization
1. **One file per major component**: `popup.css`, `styles.css`
2. **CSS variables in `:root`**: All colors, sizes, transitions
3. **Mobile-first**: Use `@media` for larger screens
4. **BEM naming**: `.block__element--modifier` for complex components
5. **Avoid !important**: Use specificity instead

### React Components
1. Import component CSS at top: `import './Button.css'`
2. Use className for styling: `<button className="button primary">`
3. Pass data as props: `<Button onClick={...} disabled={...}>`
4. No inline styles: Keep CSS in files
5. Use CSS variables for dynamic values: `style={{ '--width': '50%' }}`

### Testing Design System
- [ ] Dark mode toggle works correctly
- [ ] All buttons have consistent padding and border-radius
- [ ] Progress bars show correct colors (green → yellow → red)
- [ ] Text contrast meets WCAG AA (4.5:1 minimum)
- [ ] Spacing is consistent (4px multiples)
- [ ] Animations are smooth and not jarring
- [ ] Modals are properly centered and overlay works
- [ ] Hover/focus states are visible
