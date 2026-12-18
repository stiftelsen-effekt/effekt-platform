import AnimateHeight from "react-animate-height";
import { useId, useState } from "react";
import styles from "./Accordion.module.scss";
import { SectionBlockContentRenderer } from "../BlockContentRenderer";

export const Accordion: React.FC<{ title: string; blocks: any[] }> = ({ title, blocks }) => {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  const toggleAccordion = () => {
    setOpen(!open);
  };

  return (
    <div className={styles.accordion}>
      <h2 className={styles.header}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={contentId}
          onClick={toggleAccordion}
        >
          {title}
          <span aria-hidden="true" style={{ transform: `rotate(${open ? "180deg" : "0deg"})` }}>
            ↓
          </span>
        </button>
      </h2>
      {/* When closed, AnimateHeight also hides the content from screen readers and the keyboard */}
      <AnimateHeight id={contentId} duration={500} height={open ? "auto" : 0} animateOpacity={true}>
        <div className={styles.content}>
          <SectionBlockContentRenderer blocks={blocks} />
        </div>
      </AnimateHeight>
      <div className={styles.bottomBorder}></div>
    </div>
  );
};
