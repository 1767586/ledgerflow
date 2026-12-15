import { useEffect, useId, useRef, useState } from 'react';
import { Button, Popover, Segmented, Switch } from 'antd';
import { CloseOutlined, ControlOutlined, MoonOutlined, SunOutlined } from '@ant-design/icons';
import { useThemeStore, type ThemeName } from '../stores/theme.store';
import { useReducedTransparency } from '../hooks/useNarrow';

export function AppearanceControls() {
  const { theme, setTheme, clarity, setClarity, reduceTransparency, setReduceTransparency } =
    useThemeStore();
  const sliderId = useId();
  const systemSolid = useReducedTransparency();
  const solid = reduceTransparency || systemSolid;
  return (
    <div className="appearance-fields">
      <Segmented
        block
        value={theme}
        aria-label="主题"
        onChange={(v) => setTheme(v as ThemeName)}
        options={[
          { value: 'light', icon: <SunOutlined />, label: '亮色' },
          { value: 'dark', icon: <MoonOutlined />, label: '暗色' },
        ]}
      />
      <div className="appearance-range">
        <div>
          <label htmlFor={sliderId}>通透度</label>
          <span className="numeric">{solid ? '已关闭' : `${clarity}%`}</span>
        </div>
        <input
          className="clarity-control"
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={5}
          value={clarity}
          aria-valuetext={`${clarity}%`}
          disabled={solid}
          onChange={(e) => setClarity(e.currentTarget.valueAsNumber)}
        />
      </div>
      <div className="appearance-switch">
        <span>降低透明度</span>
        <Switch
          aria-label="降低透明度"
          checked={solid}
          disabled={systemSolid}
          onChange={setReduceTransparency}
        />
      </div>
      {systemSolid && <small>已跟随系统使用实色背景</small>}
    </div>
  );
}

export function AppearanceButton() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open]);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      arrow={false}
      placement="bottomRight"
      rootClassName="appearance-popover"
      destroyOnHidden
      content={
        <section aria-label="外观设置" className="appearance-sheet">
          <div className="appearance-head">
            <strong>外观</strong>
            <Button
              aria-label="关闭外观面板"
              type="text"
              icon={<CloseOutlined />}
              onClick={close}
            />
          </div>
          <AppearanceControls />
        </section>
      }
    >
      <button
        ref={trigger}
        className="lens lf-icon"
        aria-label="外观设置"
        title="外观设置"
        type="button"
        aria-expanded={open}
      >
        <ControlOutlined />
      </button>
    </Popover>
  );
}
