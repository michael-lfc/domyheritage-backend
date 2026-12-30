export interface Property {
  id: string;
  name: string;
  location: string;
  type: "Residential" | "Commercial" | "Land";
  price: number;
  yield: number;
  size: string;
  grade: "Grade A+" | "Grade A" | "Grade B";
  highYield: boolean;
  image: string;
  listingPurpose?: "sale" | "rent";
  source?: "approved" | "nearby";
}

export const properties: Property[] = [
  {
    id: "sterling-penthouse",
    name: "The Sterling Penthouse",
    location: "Mayfair, London",
    type: "Residential",
    price: 12450000,
    yield: 6.4,
    size: "4.2k SF",
    grade: "Grade A+",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "azure-waterfront",
    name: "Azure Waterfront Estate",
    location: "Palm Jumeirah, Dubai",
    type: "Residential",
    price: 18200000,
    yield: 7.2,
    size: "8.5k SF",
    grade: "Grade A",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "skygarden-hub",
    name: "SkyGarden Commercial Hub",
    location: "Raffles Place, Singapore",
    type: "Commercial",
    price: 45000000,
    yield: 5.8,
    size: "22k SF",
    grade: "Grade A+",
    highYield: false,
    image:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "victoria-residence",
    name: "Victoria Residence",
    location: "Victoria Island, Lagos",
    type: "Residential",
    price: 3200000,
    yield: 8.6,
    size: "3.8k SF",
    grade: "Grade A",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "abuja-heights",
    name: "Abuja Heights",
    location: "Maitama, Abuja",
    type: "Residential",
    price: 5100000,
    yield: 6.9,
    size: "5.1k SF",
    grade: "Grade A",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "lagos-commercial-centre",
    name: "Lagos Commercial Centre",
    location: "Ikoyi, Lagos",
    type: "Commercial",
    price: 9200000,
    yield: 9.1,
    size: "12k SF",
    grade: "Grade A+",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "greenfield-estate",
    name: "Greenfield Development Land",
    location: "Lekki, Lagos",
    type: "Land",
    price: 1800000,
    yield: 10.5,
    size: "2.4 Acres",
    grade: "Grade B",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "park-avenue",
    name: "Park Avenue Residences",
    location: "Manhattan, New York",
    type: "Residential",
    price: 21600000,
    yield: 5.4,
    size: "6.7k SF",
    grade: "Grade A+",
    highYield: false,
    image:
      "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "harbour-business-park",
    name: "Harbour Business Park",
    location: "Dubai Marina, Dubai",
    type: "Commercial",
    price: 24800000,
    yield: 8.2,
    size: "18k SF",
    grade: "Grade A",
    highYield: true,
    image:
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1000&q=85",
  },
];
