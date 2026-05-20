import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { X, FileText, Trash2, Plus } from 'lucide-react';

const AppContext = createContext(null);

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be within AppProvider');
  return context;
}

export function AppProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [emailModal, setEmailModal] = useState(null);

  useEffect(() => {
    // Charger l'utilisateur courant
    base44.auth.me()
      .then(u => setCurrentUser(u))
      .catch(() => {});

    // Charger AzureUsers (source principale pour les dropdowns)
    base44.entities.AzureUser.list('full_name', 500)
      .then(list => setUsers((list || []).filter(u => u.email && u.email.includes('@'))))
      .catch(e => console.error('Error loading AzureUsers:', e));

    base44.entities.Projet.list('-created_date', 500)
      .then(list => {
        const sorted = (list || []).sort((a, b) =>
          (a.display_name || '').localeCompare(b.display_name || '')
        );
        setProjects(sorted);
      })
      .catch(e => console.error('Error loading projects:', e))
      .finally(() => setLoadingProjects(false));
  }, []);

  const refreshProjects = async () => {
    setLoadingProjects(true);
    const list = await base44.entities.Projet.list('-created_date', 500);
    const sorted = (list || []).sort((a, b) =>
      (a.display_name || '').localeCompare(b.display_name || '')
    );
    setProjects(sorted);
    setLoadingProjects(false);
  };

  const refreshUsers = async () => {
    const list = await base44.entities.AzureUser.list('full_name', 500);
    setUsers((list || []).filter(u => u.email && u.email.includes('@')));
  };

  const syncFromAzure = async () => {
    setSyncing(true);
    try {
      const res = await base44.functions.invoke('syncAzureUsers', {});
      if (res.data?.success) {
        setSyncResult(res.data.results);
        await refreshUsers();
      }
    } catch (e) {
      console.error('Sync error:', e);
    } finally {
      setSyncing(false);
    }
  };

  const openPdf = (url, filename) => {
    setPdfPreview({ url, filename });
  };

  const closePdf = () => setPdfPreview(null);

  const openEmail = (record, moduleName, pdfBlob, pdfFilename) => {
    setEmailModal({ record, moduleName, pdfBlob, pdfFilename });
  };

  const closeEmail = () => setEmailModal(null);

  return (
    <AppContext.Provider
      value={{
        users,
        currentUser,
        refreshUsers,
        projects,
        loadingProjects,
        refreshProjects,
        syncing,
        syncResult,
        syncFromAzure,
        openPdf,
        closePdf,
        pdfPreview,
        openEmail,
        closeEmail,
        emailModal,
      }}
    >
      {children}

      {/* PDF VIEWER GLOBAL */}
      {pdfPreview && (
        <div
          className="fixed inset-0 bg-black/75 z-[90] flex items-center justify-center p-4"
          onClick={closePdf}
        >
          <div
            className="bg-card rounded-xl w-full max-w-5xl flex flex-col shadow-2xl border border-border"
            style={{ height: '90vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
              <p className="font-semibold text-sm truncate text-foreground">
                {pdfPreview.filename}
              </p>
              <div className="flex gap-2 shrink-0">
                <a
                  href={pdfPreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-muted transition-colors"
                >
                  ↗ Nouvel onglet
                </a>
                <a
                  href={pdfPreview.url}
                  download={pdfPreview.filename}
                  onClick={(e) => e.stopPropagation()}
                  className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors"
                >
                  ⬇ Télécharger
                </a>
                <button
                  onClick={closePdf}
                  className="px-3 py-1.5 border border-border rounded-lg text-sm hover:bg-muted transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden bg-muted">
              <object
                data={pdfPreview.url}
                type="application/pdf"
                className="w-full h-full border-0"
              >
                <div className="flex flex-col items-center justify-center h-full gap-4">
                  <p className="text-muted-foreground text-sm">
                    Aperçu non disponible
                  </p>
                  <a
                    href={pdfPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90"
                  >
                    ↗ Ouvrir dans un nouvel onglet
                  </a>
                </div>
              </object>
            </div>
          </div>
        </div>
      )}

      {/* EMAIL MODAL GLOBAL */}
      {emailModal && (
        <GlobalEmailModal
          modal={emailModal}
          users={users}
          onClose={closeEmail}
        />
      )}
    </AppContext.Provider>
  );
}

function GlobalEmailModal({ modal, users, onClose }) {
  const { record, moduleName } = modal;
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [showList, setShowList] = useState(false);
  const [subject, setSubject] = useState(
    [record.numero, record.titre].filter(Boolean).join(' — ')
  );
  const [body, setBody] = useState(
    `Bonjour,\n\nVeuillez trouver ci-joint le document ${record.numero || ''} — ${record.titre || ''}.\n\nProjet : ${record.projet_nom || '—'}\n\nCordialement`
  );
  const [extraFiles, setExtraFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const extraRef = useRef(null);

  const pdfName = [record.numero, record.titre]
    .filter(Boolean)
    .join(' — ') + '.pdf';

  const filteredUsers = users.filter((u) => {
    if (selectedUsers.find((s) => s.email === u.email)) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  const handleSend = async () => {
    if (selectedUsers.length === 0) return;
    setSending(true);
    try {
      const htmlBody = body.replace(/\n/g, '<br/>');
      for (const to of selectedUsers.map((u) => u.email)) {
        await base44.integrations.Core.SendEmail({
          to,
          subject,
          body: htmlBody,
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-y-auto shadow-2xl border border-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <h3 className="font-semibold text-foreground">Envoyer par courriel</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          {/* Destinataires */}
          <div>
            <label className="text-sm font-medium block mb-1 text-foreground">
              Destinataires
            </label>
            <div
              className="flex flex-wrap gap-1 p-2 border border-input rounded-lg min-h-[42px] cursor-text bg-background"
              onClick={() => setShowList(true)}
            >
              {selectedUsers.map((u) => (
                <span
                  key={u.email}
                  className="flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium"
                >
                  {u.full_name || u.email}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedUsers((p) =>
                        p.filter((x) => x.email !== u.email)
                      );
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowList(true);
                }}
                onFocus={() => setShowList(true)}
                placeholder={selectedUsers.length === 0 ? 'Rechercher...' : ''}
                className="flex-1 min-w-[160px] outline-none text-sm bg-transparent text-foreground"
              />
            </div>
            {showList && (
              <div className="border border-input rounded-lg shadow-lg bg-card max-h-48 overflow-y-auto mt-1 z-10 relative">
                {filteredUsers.map((u) => (
                  <button
                    key={u.email}
                    type="button"
                    onClick={() => {
                      setSelectedUsers((p) => [...p, u]);
                      setSearch('');
                      setShowList(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted text-left transition-colors"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-primary">
                        {(u.full_name || u.email).charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {u.full_name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {u.email}{u.job_title ? ` · ${u.job_title}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
                {search?.includes('@') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUsers((p) => [
                        ...p,
                        { email: search, full_name: search },
                      ]);
                      setSearch('');
                      setShowList(false);
                    }}
                    className="w-full px-3 py-2 text-sm text-primary hover:bg-muted text-left border-t border-border"
                  >
                    + Ajouter "{search}"
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Objet */}
          <div>
            <label className="text-sm font-medium block mb-1 text-foreground">
              Objet
            </label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Message */}
          <div>
            <label className="text-sm font-medium block mb-1 text-foreground">
              Message
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={5}
              className="w-full border border-input rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          {/* Pièces jointes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-foreground">
                Pièces jointes
              </label>
              <button
                type="button"
                onClick={() => extraRef.current?.click()}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <Plus size={12} /> Ajouter
              </button>
              <input
                ref={extraRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  Array.from(e.target.files).forEach((file) => {
                    const r = new FileReader();
                    r.readAsDataURL(file);
                    r.onloadend = () =>
                      setExtraFiles((p) => [
                        ...p,
                        {
                          id: Math.random().toString(36).slice(7),
                          filename: file.name,
                          base64: r.result.split(',')[1],
                          contentType: file.type,
                          size: file.size,
                        },
                      ]);
                  });
                }}
              />
            </div>
            {record.pdf_url && (
              <div className="flex items-center gap-2 p-2 bg-primary/5 border border-primary/20 rounded-lg mb-2">
                <FileText size={14} className="text-primary shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate text-foreground">
                    {pdfName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Document principal · auto
                  </p>
                </div>
              </div>
            )}
            {extraFiles.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-2 p-2 bg-muted/40 border border-border rounded-lg mb-1"
              >
                <FileText size={14} className="text-muted-foreground shrink-0" />
                <span className="text-xs flex-1 truncate text-foreground">
                  {f.filename}
                </span>
                <span className="text-xs text-muted-foreground">
                  {(f.size / 1024).toFixed(0)} KB
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setExtraFiles((p) => p.filter((x) => x.id !== f.id))
                  }
                  className="text-destructive hover:text-destructive/70"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSend}
            disabled={sending || selectedUsers.length === 0}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors font-medium disabled:opacity-50"
          >
            {sending ? '⏳ Envoi...' : '✉ Envoyer'}
          </button>
        </div>
      </div>
    </div>
  );
}