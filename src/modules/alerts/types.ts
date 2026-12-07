export interface PublicAlert {
  id: string;
  pet_name: string;
  species: 'perro' | 'gato' | 'otro';
  description: string | null;
  photo_url: string | null;
  public_lat: number;
  public_lng: number;
  status: 'activo' | 'encontrada' | 'inactiva';
  created_at: string;
}