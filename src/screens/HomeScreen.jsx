import React from "react";
import { useNavigate } from "react-router-dom";
import { DailyVerseCard } from "@/dailyverse/DailyVerseCard";
import { Icon } from "@/lib/icons";
import { useSession } from "@/auth/session";
import { HomeCommunityPreview } from "@/posts/HomeCommunityPreview";
import { PrayerBanner } from "@/home/PrayerBanner";
import { useAccountAccess } from "@/auth/guestPrompt";

export default function HomeScreen({ refreshKey = 0 }) {
  const { profile } = useSession(),
    navigate = useNavigate();
  const requireAccount = useAccountAccess();
  const quickLinks = profile
    ? [
        ["/events", "cal", "Events", "See upcoming gatherings"],
        ["/pastors", "users", "Book Pastor", "Request pastoral care"],
        ["/giving", "heart", "Giving", "Tithe, offering & more"],
        ["/bible", "book", "Bible", "Read the Word together"],
        ["/live", "play", "Live", "Join worship online"],
        ["/get-app", "download", "Get the App", "Keep City4Christ close"],
      ]
    : [
        ["/events", "cal", "Events", "See upcoming gatherings"],
        ["/bible", "book", "Bible", "Read the Word together"],
        ["/welcome", "userplus", "New here?", "Tell us you’re visiting"],
        ["/chat", "chat", "Messages", "Message someone at church", true],
      ];
  return (
    <section className="screen active home-screen" aria-label="Home">
      <section className="welcome-card fade-up">
        <h1>{profile ? `Welcome, ${profile.firstName} 🙏` : "Welcome to City4Christ"}</h1>
        <p>{profile ? "Welcome back to your faith community" : "Explore faith, community, and what’s happening at church."}</p>
      </section>
      <section className="banner-card fade-up">
        <img src="/assets/images/home-welcome-couple.jpeg" alt="Welcome to City4Christ. We’re glad you are here." />
      </section>
      <DailyVerseCard />
      <PrayerBanner />
      <div className="reference-quick-links">
        {quickLinks.map(([path, icon, label, description, needsAccount]) => (
          <button key={path} className="reference-quick-card" type="button" onClick={() => {
            if (!needsAccount || requireAccount(path)) navigate(path);
          }}>
            <span className="reference-quick-icon"><Icon name={icon} /></span>
            <strong>{label}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>
      <HomeCommunityPreview refreshKey={refreshKey} />
    </section>
  );
}
