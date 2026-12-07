import { SkillsManager } from "@/components/skills/SkillsManager";
import { getCustomCommands, getSkills } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SkillsPage() {
  const [skills, commands] = await Promise.all([getSkills(), getCustomCommands()]);

  return (
    <SkillsManager
      skills={skills.map((skill) => ({
        key: skill.key,
        name: skill.name,
        description: skill.description,
        category: skill.category,
        icon: skill.icon,
        examples: skill.examples,
        enabled: skill.enabled,
      }))}
      commands={commands.map((command) => ({
        id: command.id,
        trigger: command.trigger,
        response: command.response,
        enabled: command.enabled,
      }))}
    />
  );
}
