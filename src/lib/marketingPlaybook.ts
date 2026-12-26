export type PlaybookIdea = {
  title: string; channel: "email" | "instagram" | "facebook" | "other";
  campaign: string; objective: string; audience: string; draft: string;
  cta: string; source: string; medium: string; content: string; destination: string;
};
const website = "https://thefreshfacialbar.com";
const discovery = "https://discovery.thefreshfacialbar.com/discovery";
const base: PlaybookIdea[] = [
 {title:"Your Skin, Your Routine",channel:"instagram",campaign:"personalized_skin",
  objective:"Introduce personalized skincare",audience:"New and existing guests",
  draft:"Great skin starts with understanding your skin. Explore a personalized approach to your skincare routine.",
  cta:"Discover your skin",source:"instagram",medium:"social",content:"skin_routine_post",destination:discovery},
 {title:"Your Skincare Reset",channel:"email",campaign:"skin_reset",
  objective:"Encourage repeat visits",audience:"Past facial guests",
  draft:"Subject: Time for your skincare reset?\n\nA little time for your skin can make a difference. Explore your next facial and your at-home routine.",
  cta:"Explore our services",source:"newsletter",medium:"email",content:"reset_email",destination:website},
 {title:"A Moment for Self-Care",channel:"facebook",campaign:"self_care",
  objective:"Build local awareness",audience:"Local community",
  draft:"Make space for self-care this month. Explore facial treatments designed around your skin's needs.",
  cta:"Learn more",source:"facebook",medium:"social",content:"self_care_post",destination:website},
 {title:"Meet Skin Discovery",channel:"instagram",campaign:"skin_discovery",
  objective:"Increase Skin Discovery visits",audience:"Prospective guests",
  draft:"Not sure where to start with skincare? Our Skin Discovery experience can help you explore a personalized routine.",
  cta:"Start Skin Discovery",source:"instagram",medium:"social",content:"discovery_post",destination:discovery},
 {title:"Your Next Facial",channel:"email",campaign:"facial_followup",
  objective:"Encourage bookings",audience:"Existing customers",
  draft:"Subject: Ready for your next facial?\n\nMake time for the skincare you enjoy. See what's available at Fresh Facial Bar.",
  cta:"Explore facials",source:"newsletter",medium:"email",content:"facial_email",destination:website},
 {title:"Behind the Fresh Experience",channel:"facebook",campaign:"fresh_experience",
  objective:"Build trust and familiarity",audience:"New guests",
  draft:"A thoughtful skincare experience begins with listening. Get to know Fresh Facial Bar and our personalized approach.",
  cta:"Meet Fresh Facial Bar",source:"facebook",medium:"social",content:"experience_post",destination:website},
 {title:"Skincare Routine Check-In",channel:"instagram",campaign:"routine_checkin",
  objective:"Encourage product engagement",audience:"Skincare enthusiasts",
  draft:"When did you last review your skincare routine? Your skin's needs can change with the seasons.",
  cta:"Explore Skin Discovery",source:"instagram",medium:"social",content:"routine_checkin",destination:discovery},
 {title:"Share a Fresh Moment",channel:"facebook",campaign:"community_connection",
  objective:"Encourage engagement",audience:"Local community",
  draft:"What's your favorite way to make time for self-care? Tell us in the comments.",
  cta:"Join the conversation",source:"facebook",medium:"social",content:"community_post",destination:website},
];
function seasonal(month:number):PlaybookIdea {
 if(month===1) return {title:"New Year, Fresh Skin",channel:"instagram",campaign:"new_year_skin",objective:"Seasonal awareness",audience:"New and existing guests",draft:"A new year is a great time to refresh your skincare routine. Start with what your skin needs today.",cta:"Discover your skin",source:"instagram",medium:"social",content:"new_year_post",destination:discovery};
 if(month===2) return {title:"A Little Self-Care This February",channel:"email",campaign:"february_self_care",objective:"Seasonal engagement",audience:"Existing guests",draft:"Subject: Make room for self-care this February\n\nCelebrate a little time for yourself with a personalized skincare experience.",cta:"Explore services",source:"newsletter",medium:"email",content:"february_email",destination:website};
 if(month===5) return {title:"Mother's Day Self-Care Ideas",channel:"facebook",campaign:"mothers_day",objective:"Seasonal awareness",audience:"Local community",draft:"Looking for a thoughtful Mother's Day idea? Explore self-care experiences at Fresh Facial Bar.",cta:"Explore services",source:"facebook",medium:"social",content:"mothers_day_post",destination:website};
 if(month>=6 && month<=8) return {title:"Summer Skincare Check-In",channel:"instagram",campaign:"summer_skin",objective:"Seasonal education",audience:"Skincare enthusiasts",draft:"Summer routines deserve a check-in. Remember daily sun protection and skincare suited to your needs.",cta:"Discover your routine",source:"instagram",medium:"social",content:"summer_post",destination:discovery};
 if(month>=11) return {title:"Holiday Season Self-Care",channel:"email",campaign:"holiday_self_care",objective:"Seasonal engagement",audience:"Existing guests",draft:"Subject: A little self-care for the season\n\nMake time for your skincare routine during the busy holiday season.",cta:"Explore services",source:"newsletter",medium:"email",content:"holiday_email",destination:website};
 return {title:"Seasonal Skincare Refresh",channel:"instagram",campaign:"seasonal_skin",objective:"Seasonal awareness",audience:"New and existing guests",draft:"New season, new skincare questions? Take a moment to revisit your routine.",cta:"Discover your skin",source:"instagram",medium:"social",content:"seasonal_post",destination:discovery};
}
export function generatePlaybook(startDate:string) {
 const [y,m,d]=startDate.split("-").map(Number);
 const start=new Date(Date.UTC(y,m-1,d));
 if(!Number.isFinite(start.getTime()) || start.toISOString().slice(0,10)!==startDate) throw new Error("Invalid start date.");
 const ideas=[seasonal(m),...base];
 return ideas.map((idea,i)=>{
   const date=new Date(start);
   date.setUTCDate(date.getUTCDate()+i*3);
   return {...idea,date:date.toISOString().slice(0,10)};
 }).filter(x=>x.date<=new Date(start.getTime()+29*86400000).toISOString().slice(0,10));
}
