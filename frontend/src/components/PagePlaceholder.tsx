import type { ReactNode } from 'react';

interface PagePlaceholderProps {
  pageId: string; // P01 ~ P11
  title: string;
  subtitle: string;
  stage: 1 | 2 | 3 | 4 | 5;
  willImplement: string; // 阶段描述
  children?: ReactNode;
}

/**
 * 通用占位卡片：阶段 1 所有业务页面用它渲染。
 * 阶段 4 之前不会被实际页面组件替换。
 */
export function PagePlaceholder({
  pageId,
  title,
  subtitle,
  stage,
  willImplement,
  children,
}: PagePlaceholderProps) {
  return (
    <section className="page-placeholder">
      <span className="page-placeholder__tag">{pageId}</span>
      <h1 className="page-placeholder__title">{title}</h1>
      <p className="page-placeholder__sub">{subtitle}</p>
      {children}
      <dl className="page-placeholder__meta">
        <dt>当前阶段</dt>
        <dd>阶段 {stage}（基础架构）</dd>
        <dt>计划实现阶段</dt>
        <dd>{willImplement}</dd>
        <dt>视觉基线</dt>
        <dd>
          颜色 / 字体 / 圆角 / 阴影等令牌来自 <code>src/styles/tokens.css</code>，源头为
          <code>design/DESIGN_NOTES.md §2</code>。本占位仅展示卡片样式，不复制 Stitch HTML。
        </dd>
      </dl>
    </section>
  );
}
