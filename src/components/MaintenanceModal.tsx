"use client";

import React, { useId } from "react";
import { useTranslation } from "react-i18next";
import styles from "../styles/components/MaintenanceModal.module.css";

interface MaintenanceModalProps {
  visible: boolean;
  onRetry: () => void;
}

const MaintenanceModal: React.FC<MaintenanceModalProps> = ({ visible, onRetry }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const messageId = useId();

  if (!visible) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.container} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
        <h2 id={titleId} className={styles.title}>{t("maintenance.title")}</h2>
        <p id={messageId} className={styles.message}>{t("maintenance.message")}</p>
        <p className={styles.support}>
          {t("maintenance.support_contact", { email: "support@fcde.app" })}
        </p>
        <button type="button" className={styles.button} onClick={onRetry}>
          <span className={styles.buttonText}>{t("maintenance.retry")}</span>
        </button>
      </div>
    </div>
  );
};

export default MaintenanceModal;
