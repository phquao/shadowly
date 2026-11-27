export interface SamplePassage {
  id: string;
  label: string;
  tone: "peach" | "mint" | "sky";
  text: string;
}

export const SAMPLE_PASSAGES: SamplePassage[] = [
  {
    id: "daily-routine",
    label: "Daily routine",
    tone: "peach",
    text: "Every morning, I take a short walk around my neighborhood. The fresh air helps me clear my mind before work. Sometimes I stop at a small café and order a latte. On weekends, I usually meet my friends for brunch downtown. We talk about our plans and laugh a lot.",
  },
  {
    id: "job-interview",
    label: "Job interview",
    tone: "mint",
    text: "Thank you for inviting me to this interview. I have three years of experience in customer support. In my last role, I helped reduce response times by improving our workflow. I enjoy solving problems and working closely with my team. I believe I would be a great fit for this position.",
  },
  {
    id: "travel",
    label: "Travel",
    tone: "sky",
    text: "Excuse me, could you tell me how to get to the train station? I would like to buy a ticket to the city center. Is there a direct train, or do I need to change? How long does the journey usually take? Thank you so much for your help.",
  },
];
