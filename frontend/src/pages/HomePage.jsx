import React, { useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroSection from '../components/sections/HeroSection';
import VisaoSection from '../components/sections/VisaoSection';
import EssenciaSection from '../components/sections/EssenciaSection';
import UniversoSection from '../components/sections/UniversoSection';
import CorneliusPortalSection from '../components/sections/CorneliusPortalSection';
import ProjectsSection from '../components/sections/ProjectsSection';
import FounderSection from '../components/sections/FounderSection';
import ServicesSection from '../components/sections/ServicesSection';
import NextStepSection from '../components/sections/NextStepSection';
import DiscordModal from '../components/modals/DiscordModal';
import FadeReveal from '../components/common/FadeReveal';

export default function HomePage({ bootstrap, onNavigate }) {
  const [discordModalOpen, setDiscordModalOpen] = useState(false);

  return (
    <>
      <Navbar onNavigate={onNavigate} />
      <FadeReveal>
        <HeroSection />
      </FadeReveal>
      <FadeReveal>
        <VisaoSection />
      </FadeReveal>
      <FadeReveal>
        <EssenciaSection />
      </FadeReveal>
      <FadeReveal>
        <UniversoSection />
      </FadeReveal>
      <FadeReveal>
        <CorneliusPortalSection onNavigate={onNavigate} />
      </FadeReveal>
      <FadeReveal>
        <ProjectsSection projects={bootstrap.projects} onNavigate={onNavigate} />
      </FadeReveal>
      <FadeReveal>
        <FounderSection founder={bootstrap.founder} />
      </FadeReveal>
      <FadeReveal>
        <ServicesSection
          channels={bootstrap.channels}
          onOpenDiscordModal={() => setDiscordModalOpen(true)}
        />
      </FadeReveal>
      <FadeReveal>
        <NextStepSection />
      </FadeReveal>
      <Footer onNavigate={onNavigate} />
      <DiscordModal
        open={discordModalOpen}
        discordUrl={bootstrap.channels?.discordUrl}
        onClose={() => setDiscordModalOpen(false)}
      />
    </>
  );
}
