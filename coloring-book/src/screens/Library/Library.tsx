import { useState } from 'react';
import { CATEGORIES, illustrationsOf } from '../../config/illustrations';
import { ArrowRight, ChevronDown } from '../../components/icons';
import type { IllustrationDef } from '../../types';
import '../../styles/library.css';

const asset = (p: string) => new URL(p, document.baseURI).href;

export default function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const categories = CATEGORIES.map((c) => ({ ...c, items: illustrationsOf(c.id) })).filter((c) => c.items.length > 0);
  const [open, setOpen] = useState<Set<string>>(() => new Set(categories.slice(0, 1).map((c) => c.id)));

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <main className="library">
      <header className="lib-header">
        <div className="logo">
          <span>Цветен</span>
          <strong>Свят!</strong>
        </div>
        <div className="header-note">
          <span>За малки художници</span>
          <i aria-hidden="true">♥</i>
        </div>
      </header>

      <div className="lib-body">
        {categories.map((cat) => {
          const expanded = open.has(cat.id);
          return (
            <section key={cat.id} className="category" style={{ '--tone': cat.tone } as React.CSSProperties}>
              <h2 style={{ margin: 0 }}>
                <button
                  type="button"
                  className="category-head"
                  aria-expanded={expanded}
                  aria-controls={`cat-${cat.id}`}
                  onClick={() => toggle(cat.id)}
                >
                  <span className="category-previews" aria-hidden="true">
                    {cat.items.slice(0, 3).map((i) => (
                      <img key={i.id} src={asset(i.thumbnail)} alt="" draggable={false} />
                    ))}
                  </span>
                  <span className="category-name">{cat.name}</span>
                  <span className="round-arrow" aria-hidden="true">
                    <ChevronDown />
                  </span>
                </button>
              </h2>
              {expanded && (
                <div className="category-body" id={`cat-${cat.id}`}>
                  <div className="picture-grid">
                    {cat.items.map((ill) => (
                      <PictureCard key={ill.id} ill={ill} onOpen={onOpen} />
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}

function PictureCard({ ill, onOpen }: { ill: IllustrationDef; onOpen: (id: string) => void }) {
  return (
    <button type="button" className="picture-card" aria-label={ill.name} onClick={() => onOpen(ill.id)}>
      <div className="picture-art" style={{ '--accent': ill.accent } as React.CSSProperties}>
        <img src={asset(ill.thumbnail)} alt="" loading="lazy" draggable={false} />
      </div>
      <div className="picture-meta">
        <h3>{ill.name}</h3>
        <span className="go" aria-hidden="true">
          <ArrowRight />
        </span>
      </div>
    </button>
  );
}
