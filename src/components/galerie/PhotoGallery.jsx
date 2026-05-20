import { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Camera, X, Download, Trash2, Calendar, MapPin, Image as ImageIcon, ChevronDown } from 'lucide-react';
import { notify } from '../../lib/useNotifications';

export default function PhotoGallery({ projetId, projetNom }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCapture, setShowCapture] = useState(false);
  const [filterZone, setFilterZone] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [zones, setZones] = useState([]);
  
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const [captureState, setCaptureState] = useState({
    photo: null,
    zone: '',
    annotations: '',
    titre: ''
  });

  useEffect(() => {
    loadPhotos();
  }, [projetId]);

  const loadPhotos = async () => {
    setLoading(true);
    try {
      const list = await base44.entities.PhotoGalerie.filter({ projet_id: projetId }, '-date_photo', 500).catch(() => []);
      setPhotos(Array.isArray(list) ? list : []);
      
      // Extraire les zones uniques
      const uniqueZones = [...new Set((list || []).map(p => p.zone).filter(Boolean))];
      setZones(uniqueZones);
    } catch (e) {
      console.error('[loadPhotos]', e);
      notify('Erreur lors du chargement des photos', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCameraCapture = async () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context.drawImage(videoRef.current, 0, 0);
      setCaptureState({ ...captureState, photo: canvasRef.current.toDataURL('image/jpeg') });
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (e) {
      notify('Impossible d\'accéder à la caméra', 'error');
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      // Stocker le File natif ET une preview base64
      const reader = new FileReader();
      reader.onload = (event) => {
        setCaptureState({ ...captureState, photo: event.target.result, _file: file });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSavePhoto = async () => {
    if (!captureState.photo) {
      notify('Veuillez prendre ou sélectionner une photo', 'error');
      return;
    }

    try {
      // Utiliser le File natif si disponible, sinon convertir base64
      let fileToUpload = captureState._file;
      if (!fileToUpload && typeof captureState.photo === 'string' && captureState.photo.startsWith('data:')) {
        const res = await fetch(captureState.photo);
        const blob = await res.blob();
        fileToUpload = new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' });
      }

      // Uploader la photo
      const uploadResponse = await base44.integrations.Core.UploadFile({ file: fileToUpload });
      const photoUrl = uploadResponse.file_url;

      // Créer l'enregistrement
      const user = await base44.auth.me();
      await base44.entities.PhotoGalerie.create({
        projet_id: projetId,
        projet_nom: projetNom,
        titre: captureState.titre || `Photo ${new Date().toLocaleDateString('fr-CA')}`,
        zone: captureState.zone || 'General',
        photo_url: photoUrl,
        annotations: captureState.annotations,
        date_photo: new Date().toISOString().split('T')[0],
        pris_par: user?.email || 'Anonyme'
      });

      notify('Photo sauvegardée avec succès', 'success');
      setCaptureState({ photo: null, _file: null, zone: '', annotations: '', titre: '' });
      setShowCapture(false);
      stopCamera();
      loadPhotos();
    } catch (e) {
      console.error('[handleSavePhoto]', e);
      notify('Erreur lors de la sauvegarde', 'error');
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!confirm('Supprimer cette photo ?')) return;
    try {
      await base44.entities.PhotoGalerie.delete(photoId);
      notify('Photo supprimée', 'success');
      loadPhotos();
    } catch (e) {
      notify('Erreur lors de la suppression', 'error');
    }
  };

  const filteredPhotos = photos.filter(photo => {
    if (filterZone !== 'all' && photo.zone !== filterZone) return false;
    if (filterDate && photo.date_photo !== filterDate) return false;
    return true;
  });

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Chargement de la galerie...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Bouton capture */}
      <button
        type="button"
        onClick={() => {
          setShowCapture(true);
          setTimeout(() => startCamera(), 100);
        }}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
      >
        <Camera className="w-4 h-4" />
        Prendre une photo
      </button>

      {/* Filtres */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/30 p-4 rounded-lg">
        <div>
          <label className="text-xs font-semibold text-muted-foreground mb-1 block">Zone du chantier</label>
          <select
            value={filterZone}
            onChange={(e) => setFilterZone(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="all">Toutes les zones</option>
            {zones.map(z => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground mb-1 block">Date</label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Galerie */}
      {filteredPhotos.length === 0 ? (
        <div className="text-center py-12 bg-muted/20 rounded-lg">
          <ImageIcon className="w-12 h-12 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Aucune photo trouvée</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPhotos.map(photo => (
            <div key={photo.id} className="bg-card rounded-lg border border-border overflow-hidden hover:shadow-md transition-shadow">
              <div className="aspect-video bg-muted overflow-hidden">
                <img src={photo.photo_url} alt={photo.titre} className="w-full h-full object-cover" />
              </div>
              <div className="p-3 space-y-2">
                <p className="text-sm font-semibold text-foreground truncate">{photo.titre}</p>
                
                <div className="space-y-1 text-xs text-muted-foreground">
                  {photo.zone && (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {photo.zone}
                    </div>
                  )}
                  {photo.date_photo && (
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(photo.date_photo).toLocaleDateString('fr-CA')}
                    </div>
                  )}
                </div>

                {photo.annotations && (
                  <p className="text-xs text-foreground bg-muted/30 p-2 rounded line-clamp-2">{photo.annotations}</p>
                )}

                <div className="flex gap-2 pt-2 border-t border-border">
                  <a
                    href={photo.photo_url}
                    download
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs rounded border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  >
                    <Download className="w-3 h-3" />
                    Télécharger
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(photo.id)}
                    className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs rounded border border-border hover:bg-destructive/10 text-destructive transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal capture */}
      {showCapture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card">
              <h2 className="text-base font-semibold text-foreground">Ajouter une photo</h2>
              <button
                type="button"
                onClick={() => {
                  setShowCapture(false);
                  stopCamera();
                  setCaptureState({ photo: null, _file: null, zone: '', annotations: '', titre: '' });
                }}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Capture vidéo */}
              {!captureState.photo && (
                <div className="space-y-3">
                  <div className="bg-black rounded-lg overflow-hidden">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full h-64 object-cover"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCameraCapture}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
                    >
                      <Camera className="w-4 h-4" />
                      Capturer
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
                    >
                      Galerie
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </div>
              )}

              {/* Aperçu */}
              {captureState.photo && (
                <div className="space-y-3">
                  <img src={captureState.photo} alt="Aperçu" className="w-full h-64 object-cover rounded-lg" />
                  <button
                    type="button"
                    onClick={() => setCaptureState({ ...captureState, photo: null })}
                    className="w-full px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
                  >
                    Reprendre
                  </button>
                </div>
              )}

              <canvas ref={canvasRef} className="hidden" />

              {/* Formulaire */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Titre *</label>
                <input
                  type="text"
                  value={captureState.titre}
                  onChange={(e) => setCaptureState({ ...captureState, titre: e.target.value })}
                  placeholder="Titre de la photo"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Zone du chantier</label>
                <input
                  type="text"
                  value={captureState.zone}
                  onChange={(e) => setCaptureState({ ...captureState, zone: e.target.value })}
                  placeholder="ex: Fondations, Toiture, Intérieur"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Annotations</label>
                <textarea
                  value={captureState.annotations}
                  onChange={(e) => setCaptureState({ ...captureState, annotations: e.target.value })}
                  placeholder="Notes sur la photo (optionnel)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 h-20 resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setShowCapture(false);
                    stopCamera();
                    setCaptureState({ photo: null, _file: null, zone: '', annotations: '', titre: '' });
                    }}
                    className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
                    >
                    Annuler
                </button>
                <button
                  type="button"
                  onClick={handleSavePhoto}
                  disabled={!captureState.photo || !captureState.titre}
                  className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  Sauvegarder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}