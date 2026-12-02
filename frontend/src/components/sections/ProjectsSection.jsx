import React from 'react';

export default function ProjectsSection({ projects, onNavigate }) {
  return (
    <section id="projetos" className="hb-section">
      <div className="hb-section-inner">
        <div className="essencia-header">
          <div>
            <span className="section-index-label">
              05 / PORTFÓLIO &amp; CASOS PRÁTICOS (GITHUB GABRIELLCODE)
            </span>
            <h2 className="section-heading-xl">PROJETOS BASE &amp; ENTREGAS.</h2>
          </div>
          <p className="essencia-right-note" style={{ maxWidth: 360 }}>
            Soluções reais desenvolvidas sob a liderança de nosso fundador no
            repositório oficial{' '}
            <a
              href="https://github.com/GabriellCode"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#fff', textDecoration: 'underline' }}
            >
              GitHub GabriellCode
            </a>
            .
          </p>
        </div>

        <div className="projects-grid">
          {(projects || []).map((proj, idx) => {
            const isInternal = typeof proj.githubUrl === 'string' && proj.githubUrl.startsWith('/');
            return (
              <a
                key={proj.slug || idx}
                href={proj.githubUrl}
                target={isInternal ? undefined : '_blank'}
                rel={isInternal ? undefined : 'noopener noreferrer'}
                className="project-card"
                onClick={
                  isInternal && onNavigate
                    ? (e) => {
                        e.preventDefault();
                        onNavigate(proj.githubUrl);
                      }
                    : undefined
                }
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="essencia-card-num" style={{ marginBottom: 0 }}>
                      0{idx + 1} /
                    </span>
                    <span className="project-lang-badge">{proj.language}</span>
                  </div>
                  <h3 className="project-title">{proj.name}</h3>
                  <div className="project-tagline">{proj.tagline}</div>
                  <p className="project-desc">{proj.description}</p>
                </div>

                <div>
                  <div className="project-tags-row">
                    {(proj.tags || []).map((t, i) => (
                      <span key={i} className="project-tag">{t}</span>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: 18,
                      paddingTop: 14,
                      borderTop: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontFamily: 'var(--font-mono)'
                    }}
                  >
                    <span>{isInternal ? 'Usar no Cornelius.AI' : 'Explorar Projeto'}</span>
                    <span>{isInternal ? '→' : '↗'}</span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
