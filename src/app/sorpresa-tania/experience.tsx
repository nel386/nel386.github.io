"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import styles from "./experience.module.css";

const ArcadeSequence = dynamic(() => import("./arcade-sequence"), {
  ssr: false,
  loading: () => (
    <output className={styles.arcadeLoading}>
      Preparando el siguiente recuerdo…
    </output>
  ),
});

type Memory = {
  id: string;
  title: string;
  place: string;
  tone: string;
  note: string;
  rotation: string;
};

const memories: Memory[] = [
  {
    id: "01",
    title: "Una historia nuestra",
    place: "En el tablón",
    tone: "rose",
    note: "Aquí irá una de vuestras fotos y una nota escrita para ella.",
    rotation: "-3deg",
  },
  {
    id: "02",
    title: "Un recuerdo que guardar",
    place: "Junto a la lámpara",
    tone: "amber",
    note: "El reverso guardará unas pocas palabras elegidas por ti.",
    rotation: "2deg",
  },
  {
    id: "03",
    title: "Un día para volver",
    place: "En la estantería",
    tone: "blue",
    note: "La foto real ocupará este espacio cuando incorporemos el ZIP.",
    rotation: "-2deg",
  },
  {
    id: "04",
    title: "Algo que solo sabéis vosotros",
    place: "Sobre la mesa",
    tone: "plum",
    note: "Esta tarjeta es provisional: aún no contiene recuerdos inventados.",
    rotation: "3deg",
  },
];

const bulbIds = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"];

function Bulbs() {
  return (
    <div className={styles.bulbs} aria-hidden="true">
      {bulbIds.map((id) => (
        <span key={id} />
      ))}
    </div>
  );
}

export default function BirthdayExperience() {
  const [entered, setEntered] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [openMemory, setOpenMemory] = useState<string | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [gameMode, setGameMode] = useState(false);

  const activeMemory = memories.find((memory) => memory.id === openMemory);

  useEffect(() => {
    if (!activeMemory) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMemory(null);
        setShowNote(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeMemory]);

  if (gameMode) {
    return <ArcadeSequence onExit={() => setGameMode(false)} />;
  }

  function openCard(id: string) {
    setOpenMemory(id);
    setShowNote(false);
    setRevealed((current) =>
      current.includes(id) ? current : [...current, id],
    );
  }

  function closeCard() {
    setOpenMemory(null);
    setShowNote(false);
  }

  return (
    <main className={styles.experience}>
      {!entered ? (
        <section className={styles.cover} aria-labelledby="cover-title">
          <div className={styles.coverGlow} aria-hidden="true" />
          <div className={styles.coverCopy}>
            <p className={styles.kicker}>14 · 12 · 2026</p>
            <span className={styles.coverRule} aria-hidden="true" />
            <h1 id="cover-title">
              Para Tania,
              <br />
              con todo lo nuestro.
            </h1>
            <p className={styles.coverIntro}>
              Hay recuerdos que merecen quedarse un ratito más.
            </p>
            <button
              className={styles.enterButton}
              type="button"
              onClick={() => setEntered(true)}
            >
              Entrar <span aria-hidden="true">↗</span>
            </button>
          </div>
          <div className={styles.coverStamp} aria-hidden="true">
            <span>Un</span>
            <strong>14</strong>
            <span>de diciembre</span>
          </div>
          <p className={styles.coverFoot}>Hecho con cariño · Málaga</p>
        </section>
      ) : (
        <section className={styles.room} aria-labelledby="room-title">
          <div className={styles.roomTexture} aria-hidden="true" />
          <Bulbs />
          <header className={styles.roomHeader}>
            <button
              className={styles.backButton}
              type="button"
              onClick={() => setEntered(false)}
            >
              <span aria-hidden="true">←</span> Portada
            </button>
            <div className={styles.roomHeading}>
              <p className={styles.kicker}>Un lugar para volver</p>
              <h1 id="room-title">
                Algunas cosas
                <br className={styles.mobileBreak} /> se descubren despacio.
              </h1>
            </div>
            <p className={styles.roomCount}>
              {revealed.length.toString().padStart(2, "0")} <span>/ 04</span>
            </p>
          </header>

          <div className={styles.roomBody}>
            <div className={styles.wall}>
              <div className={styles.wallShading} aria-hidden="true" />
              <div className={styles.window} aria-hidden="true">
                <i />
                <b />
              </div>
              <div className={styles.shelf} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className={styles.plant} aria-hidden="true">
                <i />
                <i />
                <i />
                <b />
              </div>
              <div className={styles.desk} aria-hidden="true">
                <i />
                <b />
              </div>
              <div className={styles.lamp} aria-hidden="true">
                <i />
                <b />
              </div>
              <div className={styles.roomLabel} aria-hidden="true">
                <span>recuerdos</span>
                <i />
              </div>

              {memories.map((memory, index) => {
                const isRevealed = revealed.includes(memory.id);
                return (
                  <button
                    className={`${styles.polaroid} ${styles[`polaroid${index + 1}`]} ${styles[memory.tone]} ${isRevealed ? styles.isRevealed : ""}`}
                    key={memory.id}
                    type="button"
                    aria-label={`${isRevealed ? "Abrir" : "Descubrir"} Polaroid ${memory.id}: ${memory.place}`}
                    onClick={() => openCard(memory.id)}
                    style={{ "--tilt": memory.rotation } as React.CSSProperties}
                  >
                    <span className={styles.photoWindow}>
                      <span
                        className={styles.photoPlaceholder}
                        aria-hidden="true"
                      >
                        <i />
                        <b />
                        <em />
                      </span>
                      {!isRevealed && (
                        <span className={styles.photoVeil} aria-hidden="true" />
                      )}
                    </span>
                    <span className={styles.polaroidCaption}>
                      {isRevealed ? memory.title : "Toca para revelar"}
                    </span>
                    <span className={styles.photoPin} aria-hidden="true" />
                  </button>
                );
              })}

              <div className={styles.tableNote} aria-hidden="true">
                <span>Para cuando quieras volver</span>
                <i>♡</i>
              </div>
            </div>
            <aside className={styles.roomAside}>
              <span className={styles.asideIndex}>01 — 04</span>
              <p>
                Un pequeño archivo
                <br />
                de momentos compartidos.
              </p>
              <div className={styles.asideLine} />
              <span className={styles.asideHint}>
                Acércate a una foto
                <br />y deja que se revele.
              </span>
              <span className={styles.asideMark} aria-hidden="true">
                ✳
              </span>
            </aside>
          </div>
          <p className={styles.prototypeNote}>
            Prototipo visual · aquí irán las fotos reales y las notas personales
          </p>
        </section>
      )}

      {activeMemory && (
        <div className={styles.dialogBackdrop}>
          <section
            className={styles.memoryDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="memory-title"
          >
            <button
              className={styles.dialogClose}
              type="button"
              aria-label="Cerrar recuerdo"
              onClick={closeCard}
            >
              ×
            </button>
            <div
              className={`${styles.dialogPolaroid} ${activeMemory ? styles[activeMemory.tone] : ""} ${showNote ? styles.dialogFlipped : ""}`}
            >
              <div className={styles.dialogPhotoSide}>
                <span className={styles.photoWindow}>
                  <span className={styles.photoPlaceholder} aria-hidden="true">
                    <i />
                    <b />
                    <em />
                  </span>
                </span>
                <h2 id="memory-title">{activeMemory.title}</h2>
                <span className={styles.dialogSub}>
                  La foto se revelará aquí
                </span>
              </div>
              <div className={styles.dialogNoteSide}>
                <span className={styles.noteDate}>14 · 12 · 26</span>
                <p>{activeMemory.note}</p>
                <span className={styles.noteSignature}>Con cariño, N.</span>
                {activeMemory.id === "04" && (
                  <button
                    className={styles.hiddenThread}
                    type="button"
                    onClick={() => setGameMode(true)}
                  >
                    Seguir el hilo <span aria-hidden="true">↗</span>
                  </button>
                )}
              </div>
            </div>
            <button
              className={styles.flipButton}
              type="button"
              onClick={() => setShowNote((value) => !value)}
            >
              {showNote ? "Ver la foto" : "Girar Polaroid"}{" "}
              <span aria-hidden="true">↻</span>
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
