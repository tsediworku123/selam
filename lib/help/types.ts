export type HelpResource = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  region: string;
  cityOrWoreda: string;
  phone: string | null;
  hours: string | null;
  languages: string[] | null;
  publicLocationNote: string | null;
  acceptsReferrals: boolean;
};
