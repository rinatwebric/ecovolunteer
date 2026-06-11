export type PickedLocation = {
  lat: number;
  lng: number;
};

let pendingLocation: PickedLocation | null = null;

export const setPendingLocation = (location: PickedLocation) => {
  pendingLocation = location;
};

export const consumePendingLocation = (): PickedLocation | null => {
  const value = pendingLocation;
  pendingLocation = null;
  return value;
};
