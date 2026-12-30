export interface Property {
  id: number;
  title: string;
  location: string;
  image: string;
  badge: string;
  badgeColor: string;
  metricLabel: string;
  metricValue: string;
  minimum: string;
}

export const properties: Property[] = [
  {
    id: 1,
    title: "Azure Coast Residences",
    location: "Côte d'Azur, France",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuDa0H1EBbqz2OLD-bqqiakXGJW9kERcpmpMb2z_-Nf7061NNqJYHXmIlCsT3BbfqDoKDqLZtDLfyXqKoXwJOJsXl-Go2vGaXJ_KxNXr5KW32VYP09ctsK3XNqTPo2B6C1rUN7LfEpKQov-bF472B4Mrj5npDXFd84vPa0F9mKu76EqhK6m_RxOslxYZeJjTYvYdoDeYSxLT0LDTG184i0nt-BKL_r3WIxOL-BBQvGZkFUuh4AKtp82mgHSDm1OiSEKYZvX90KLdhjI",
    badge: "Premium Grade",
    badgeColor: "bg-[#D4A017]",
    metricLabel: "Net Yield",
    metricValue: "8.4%",
    minimum: "$250k",
  },
  {
    id: 2,
    title: "Dubai Waterfront Potential",
    location: "Business Bay, Dubai",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuD0M10uPPPsDN9Pgwcve0HbJbSgojh6M1j_nTdKmnOYv02M8XH_ocGR1W88NSCEJ8lTcyMgXvI_TrqzIwAP5C6jRxt4ZRcdGUHa7tyHr27mARh1iihq8-DD8_nRCJrKoBVswB39kaOOv0yJ5KCZiCMBT-7aw1zZhtm3Ul_jY_SS-2GD2KH9Taaz8qDpVKfl4_-0XWaPDocM7Qv7HVG1BT6FYvDjklQ3jd7sO563a9MpxgA8eqGk4NQtx7bzJRKaFj9z5uK7nq_CTlM",
    badge: "Growth Focus",
    badgeColor: "bg-[#0B4D91]",
    metricLabel: "Est. Appreciation",
    metricValue: "12.2%",
    minimum: "$180k",
  },
  {
    id: 3,
    title: "Belgravia Regency Estate",
    location: "London, UK",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuD1YjX9-lszhafa_RKeGEM3Zk29GfJrp5kgzov_1ZN0sW3a2R0JmAdE9SOq6CUR8PhsbR_IlykKWaBw4Ch9cPuIHzRF-taqCVzIy7GfEISmS78nIGMths4S59x5lP6SpqgcDxsSt90VlXh0JRmpIqoEfwx0ETznymeMS4N0fEMVm-w_vyXduAUDFWGcaEG6m8nKsq2RVL_4gpjPoyJFViNYDE0UZmH71_7tRRerApu9ZtwWh54yIDQEJyLcSVeZHSVHf_2z6RpX6HQ",
    badge: "Institutional",
    badgeColor: "bg-[#795900]",
    metricLabel: "Stable Yield",
    metricValue: "4.1%",
    minimum: "$1.2M",
  },
];
