export type StoreHours = {
  day: string;
  opens: string;
  closes: string;
};

export type Store = {
  id: string;
  name: string;
  slug: string;
  address: {
    street: string;
    postalCode: string;
    city: string;
  };
  lat: number;
  lng: number;
  phone?: string;
  hours?: StoreHours[];
  url: string;
};
