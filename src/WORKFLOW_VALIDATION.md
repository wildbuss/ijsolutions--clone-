# Workflow de Validation - Rapports Journaliers & Sous-traitants

## Vue d'ensemble
Système de validation hiérarchique permettant aux superviseurs (admin/gestionnaire) d'approuver ou rejeter les rapports journaliers et les entrées de sous-traitants.

## Fonctionnalités

### 1. Rapports Journaliers
- **Soumission** : Le rédacteur soumet son rapport (statut: brouillon → en_attente)
- **Validation** : Les superviseurs peuvent approuver ou rejeter avec commentaire
- **Rejet** : Le rapport retourne en brouillon avec motif
- **Approbation** : Le rapport est verrouillé (statut: approuvé)
- **Historique** : Toutes les actions sont tracées avec date, auteur et commentaire

### 2. Entrées Sous-traitants
- **Soumission automatique** : Chaque entrée crée une demande de validation
- **Validation** : Les superviseurs valident les heures et activités
- **Impact budget** : Seules les entrées approuvées comptabilisent dans le budget

### 3. Superviseurs
Peuvent valider :
- Utilisateurs avec rôle `admin`
- Utilisateurs avec rôle `gestionnaire`
- Champ optionnel `superviseur` dans le dossier (à implémenter)

### 4. Notifications
- **In-app** : Badge dans le dossier montre les validations en attente
- **Historique** : Onglet "Validation" dans le détail du rapport

## Entités créées

### DailyReportApproval
```json
{
  "report_id": "uuid",
  "dossier_id": "uuid",
  "statut": "en_attente|approuve|rejete",
  "soumis_par": "email",
  "soumis_le": "datetime",
  "valide_par": "email",
  "valide_le": "datetime",
  "rejet_par": "email",
  "rejet_le": "datetime",
  "motif_rejet": "text",
  "commentaire_validation": "text",
  "historique": []
}
```

### SubcontractorEntryApproval
```json
{
  "entry_id": "uuid",
  "phase_id": "uuid",
  "rapport_id": "uuid",
  "dossier_id": "uuid",
  "entreprise": "string",
  "activite_nom": "string",
  "statut": "en_attente|approuve|rejete",
  "heures_totales": "number"
}
```

## Composants UI

### ApprovalActions.jsx
- `SupervisorActions` : Boutons Approuver/Rejeter avec modale
- `ApprovalStatusBadge` : Badge coloré selon le statut
- `ApprovalHistory` : Timeline des validations

### ApprovalPendingList.jsx
- Liste des validations en attente pour un dossier
- Affiché uniquement pour les superviseurs
- Liens directs vers les rapports à valider

## Integration

### Dans DailyReportDetail
1. Bouton "Soumettre" (visible si statut=brouillon)
2. Badge de statut de validation
3. Onglet "Validation" avec historique et actions

### Dans FinanceDossierDetail
1. Section "Validations en attente" (superviseurs uniquement)
2. Liste des rapports et entrées à valider

## Workflow typique

```
Rédacteur → Crée rapport (brouillon)
           → Ajoute cartes, phases, PJ
           → Clique "Soumettre"
           
Superviseur → Voit notification dans dossier
            → Ouvre le rapport
            → Consulte l'onglet Validation
            → Clique "Approuver" ou "Rejeter"
            → Ajoute commentaire
            
Rédacteur → Reçoit notification (à implémenter)
           → Si rejeté : modifie et resoumet
           → Si approuvé : rapport verrouillé
```

## Améliorations futures
- [ ] Notifications email automatiques
- [ ] Délais de validation configurables
- [ ] Rappels automatiques
- [ ] Validation en batch (plusieurs rapports)
- [ ] Export PDF des validations
- [ ] Statistiques de temps de validation