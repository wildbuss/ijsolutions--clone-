import { useState } from 'react';
import { base44 } from '@/api/base44Client';

const AZURE_USERS = [
  { azure_id: "0d925812", full_name: "Alexandre Lamoureux", email: "alamoureux@interlag.com" },
  { azure_id: "1ecab8bd", full_name: "Alexandre Robert", email: "arobert@interlag.com" },
  { azure_id: "02b48712", full_name: "Annik Ouellette", email: "aouellette@interlag.com" },
  { azure_id: "02765ad5", full_name: "Antoine Morneau", email: "amorneau@interlag.com" },
  { azure_id: "28327a9c", full_name: "Audrey Lachapelle", email: "alachapelle@interlag.com" },
  { azure_id: "d7e58bf4", full_name: "Carlos Ackermann", email: "cackermann@interlag.com" },
  { azure_id: "e047dc9f", full_name: "Charles Péloquin", email: "cpeloquin@interlag.com" },
  { azure_id: "b8fe96d5", full_name: "Charles Thibodeau", email: "cthibodeau@interlag.com" },
  { azure_id: "611abb04", full_name: "Christophe Godfrine", email: "cgodfrine@interlag.com" },
  { azure_id: "c15894e3", full_name: "David Gagnon", email: "dgagnon@interlag.com" },
  { azure_id: "e7b85ac8", full_name: "Dylan Gervais", email: "dylan@interlag.com" },
  { azure_id: "db28adae", full_name: "Élizabeth Dufort", email: "elizabeth@interlag.com" },
  { azure_id: "8b14eb39", full_name: "Emilie Dufort", email: "edufort@interlag.com" },
  { azure_id: "6fbf6b76", full_name: "Éric Brassard", email: "ebrassard@interlag.com" },
  { azure_id: "54f059b1", full_name: "Erik Gauthier", email: "egauthier@interlag.com" },
  { azure_id: "dc529712", full_name: "Fabien Cote", email: "fcote@interlag.com" },
  { azure_id: "8d8f8bb9", full_name: "Francis Quesnel", email: "fquesnel@interlag.com" },
  { azure_id: "90128779", full_name: "Hugo Decuyper", email: "hdecuyper@interlag.com" },
  { azure_id: "659e156e", full_name: "Hugues Després", email: "hdespres@interlag.com" },
  { azure_id: "ff9fafac", full_name: "Iveta Plihal", email: "iplihal@interlag.com" },
  { azure_id: "20700f8a", full_name: "Jean-François Bernier", email: "jfbernier@interlag.com" },
  { azure_id: "5d1f3a76", full_name: "Jean-Sébastien Valiquette", email: "jvaliquette@interlag.com" },
  { azure_id: "60d0059e", full_name: "Jérôme Dubois Grenier", email: "jdubois@interlag.com" },
  { azure_id: "e0815088", full_name: "Jessica Forget", email: "jforget@interlag.com" },
  { azure_id: "3480e0ae", full_name: "Jessica Lepage", email: "jlepage@interlag.com" },
  { azure_id: "01d89b70", full_name: "Jodie Ideho", email: "jideho@interlag.com" },
  { azure_id: "1bfb4b00", full_name: "Joel Cote", email: "jcote@interlag.com" },
  { azure_id: "43f22172", full_name: "Jonathan Deslauriers", email: "jdeslauriers@interlag.com" },
  { azure_id: "3403f692", full_name: "Jose Munoz", email: "jmunoz@interlag.com" },
  { azure_id: "d47684b5", full_name: "Justin Cote", email: "justincote@interlag.com" },
  { azure_id: "b6f3caf1", full_name: "Kevin Vo-Lavictoire", email: "kvo-lavictoire@interlag.com" },
  { azure_id: "9ea02dfe", full_name: "Louis-Philippe Derome", email: "lpderome@interlag.com" },
  { azure_id: "ad5407ae", full_name: "Magalie Ethier", email: "methier@interlag.com" },
  { azure_id: "2baf2698", full_name: "Marc-Antoine Pinheiro", email: "mapinheiro@interlag.com" },
  { azure_id: "a53c02df", full_name: "Marco Cloutier", email: "mcloutier@interlag.com" },
  { azure_id: "a2cd32db", full_name: "Mario Parenteau", email: "mparenteau@interlag.com" },
  { azure_id: "48601f52", full_name: "Martin Poitras", email: "mpoitras@interlag.com" },
  { azure_id: "de5a26f3", full_name: "Martine Dupuis", email: "mdupuis@interlag.com" },
  { azure_id: "9f65c2bb", full_name: "Mathieu Fontaine", email: "mfontaine@interlag.com" },
  { azure_id: "84e2d80a", full_name: "Mathieu Jolicoeur", email: "mjolicoeur@interlag.com" },
  { azure_id: "270ff4e1", full_name: "Maxime Genest", email: "mgenest@interlag.com" },
  { azure_id: "6357837c", full_name: "Michael Bélanger", email: "mbelanger@interlag.com" },
  { azure_id: "de651823", full_name: "Nathalie Lamarre", email: "nlamarre@interlag.com" },
  { azure_id: "39f5b817", full_name: "Patrick Deschenes", email: "pdeschenes@interlag.com" },
  { azure_id: "89231785", full_name: "Pier-Luc Lapalme", email: "pllapalme@interlag.com" },
  { azure_id: "4d56edce", full_name: "Pierre Mercier", email: "pmercier@interlag.com" },
  { azure_id: "02885507", full_name: "Raffael Robineau", email: "rrobineau@interlag.com" },
  { azure_id: "527dd4b9", full_name: "Raman Wais", email: "rwais@interlag.com" },
  { azure_id: "33680a10", full_name: "Raphael Henry", email: "rhenry@interlag.com" },
  { azure_id: "72fdae58", full_name: "Réjean Bilodeau", email: "rbilodeau@interlag.com" },
  { azure_id: "5c48209d", full_name: "Sebastien Bilodeau", email: "sbilodeau@interlag.com" },
  { azure_id: "4c6dbbbe", full_name: "Shawn Lapare", email: "slapare@interlag.com" },
  { azure_id: "f82c8104", full_name: "Simon Lachapelle", email: "slachapelle@interlag.com" },
  { azure_id: "45a4c778", full_name: "Steeve Tremblay", email: "stremblay@interlag.com" },
  { azure_id: "c5b4c96c", full_name: "Stéphane Langevin", email: "slangevin@interlag.com" },
  { azure_id: "59e741c8", full_name: "Stéphane Côté", email: "stephanecote@interlag.com" },
  { azure_id: "23d9e55c", full_name: "Stéphane Côté Monteur", email: "scote@interlag.com" },
  { azure_id: "b9995c81", full_name: "Thomas Raffour", email: "traffour@interlag.com" },
  { azure_id: "468c724d", full_name: "Tobby Morel", email: "tmorel@interlag.com" },
  { azure_id: "2caae168", full_name: "Yann Vourc'h", email: "yvourch@interlag.com" },
  { azure_id: "97cdcaa8", full_name: "Yannick Perreault", email: "yperreault@interlag.com" },
  { azure_id: "6c4ecfa3", full_name: "Yvan Tasco", email: "ytasco@interlag.com" },
  { azure_id: "737669eb", full_name: "Zachary Garneau", email: "zgarneau@interlag.com" },
];

export default function ImportAzureUsers() {
  const [log, setLog] = useState([]);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  const addLog = (msg) => setLog(prev => [...prev, msg]);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  const runImport = async () => {
    setRunning(true);
    setLog([]);
    setDone(false);

    // Load existing users once
    const existing = await base44.entities.User.list();
    const existingEmails = new Set(existing.map(u => u.email?.toLowerCase()).filter(Boolean));

    let created = 0, skipped = 0, errors = 0;
    const total = AZURE_USERS.length;

    for (let i = 0; i < AZURE_USERS.length; i++) {
      const u = AZURE_USERS[i];
      addLog(`[${i + 1}/${total}] Traitement : ${u.full_name}`);

      if (existingEmails.has(u.email.toLowerCase())) {
        addLog(`⏭ Ignoré (existe déjà) : ${u.full_name} <${u.email}>`);
        skipped++;
        continue;
      }

      let success = false;
      let attempts = 0;

      while (!success) {
        attempts++;
        try {
          await base44.users.inviteUser(u.email, 'user');

          // Wait then fetch to update azure_id / full_name
          await sleep(1500);
          const fresh = await base44.entities.User.filter({ email: u.email });
          if (fresh.length > 0) {
            await base44.entities.User.update(fresh[0].id, {
              azure_id: u.azure_id,
              full_name: u.full_name,
            });
          }

          addLog(`✅ Créé : ${u.full_name} <${u.email}>`);
          created++;
          success = true;

          // Delay before next user
          if (i < AZURE_USERS.length - 1) await sleep(2000);

        } catch (e) {
          const msg = e.message || '';
          if (msg.toLowerCase().includes('rate limit') || msg.includes('429')) {
            addLog(`⚠️ Rate limit — attente 10s avant de réessayer ${u.email}…`);
            await sleep(10000);
            // retry same user (loop continues)
          } else {
            addLog(`❌ Erreur ${u.email} : ${msg}`);
            errors++;
            success = true; // don't retry on non-rate-limit errors
          }
        }
      }
    }

    addLog(`\n═══ TERMINÉ ═══  ✅ Créés: ${created}  ⏭ Ignorés: ${skipped}  ❌ Erreurs: ${errors}`);
    setDone(true);
    setRunning(false);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="bg-card border border-border rounded-xl p-6">
        <h1 className="text-xl font-bold text-foreground mb-2">Import utilisateurs Azure AD</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Importe {AZURE_USERS.length} utilisateurs Interlag. Les doublons (email existant) sont ignorés.
        </p>

        <button
          onClick={runImport}
          disabled={running || done}
          className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 mb-6"
        >
          {running ? '⏳ Import en cours…' : done ? '✅ Import terminé' : '▶ Lancer l\'import'}
        </button>

        {log.length > 0 && (
          <div className="bg-muted/30 border border-border rounded-lg p-4 max-h-96 overflow-y-auto font-mono text-xs space-y-0.5">
            {log.map((line, i) => (
              <div key={i} className={
                line.startsWith('✅') ? 'text-green-600' :
                line.startsWith('⏭') ? 'text-muted-foreground' :
                line.startsWith('❌') ? 'text-red-600' :
                'text-foreground font-bold'
              }>
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}