'use client';

import { Blocks, BookOpen, CircleHelp, CloudSun, CodeXml, Fish, Gamepad2, Image as Picture, ListTodo, Map, Music2, Puzzle, Route, Stars, TrafficCone } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { ProjectExamples } from './project-examples';
import styles from './landing-page.module.css';

const tracks = [
  {
    id: 'junior', name: 'Jr Blocks', Icon: Puzzle,
    classes: 'Classes 1–2 · Basic / Classes 3–4 · Advanced',
    example: 'Move a character through a picture-led story, then use sequences and events to change what happens next.',
    concepts: ['Sequences', 'Events', 'Stories'],
    projects: [
      { title: 'Traffic light', summary: 'Put three colored scenes in order.', Icon: TrafficCone },
      { title: 'Interactive story', summary: 'Tap a character to start the next scene.', Icon: BookOpen },
      { title: 'Underwater parade', summary: 'Repeat a sequence to move a school of fish.', Icon: Fish },
      { title: 'Play a rhythm', summary: 'Arrange picture blocks to play a beat.', Icon: Music2 },
    ],
  },
  {
    id: 'blocks', name: 'Blocks', Icon: Blocks,
    classes: 'Classes 4–7',
    example: 'Use visual coding to build games and animations. Planned specialist courses can use advanced robotics or AI tools.',
    concepts: ['Loops', 'Conditions', 'Robotics'],
    projects: [
      { title: 'Catch falling stars', summary: 'Use collisions and a score variable.', Icon: Stars },
      { title: 'Robot route', summary: 'Use loops and turns to follow a path.', Icon: Route },
      { title: 'Maze challenge', summary: 'Change direction when a character hits a wall.', Icon: Map },
      { title: 'Animated music video', summary: 'Sync sprite animations to sound with events.', Icon: Music2 },
      { title: 'Picture sorter', summary: 'Try sorting images with advanced AI blocks.', Icon: Picture },
    ],
  },
  {
    id: 'coding', name: 'Coding', Icon: CodeXml,
    classes: 'Class 8 and above · Basic or Advanced',
    example: 'Learn JavaScript or Python fundamentals, then organize a larger project across multiple files and libraries.',
    concepts: ['JavaScript', 'Python', 'Projects'],
    projects: [
      { title: 'Quiz engine', summary: 'Read questions from a file and score responses.', Icon: CircleHelp },
      { title: 'Game with levels', summary: 'Split levels, scoring, and controls into modules.', Icon: Gamepad2 },
      { title: 'Weather dashboard', summary: 'Fetch forecasts and chart daily temperatures.', Icon: CloudSun },
      { title: 'Study planner', summary: 'Save tasks and sort them by due date.', Icon: ListTodo },
    ],
  },
];

export function JourneyTabs() {
  return <Tabs.Root defaultValue={tracks[0].id} className={styles.journey}>
    <Tabs.List className={styles.trackList} aria-label="Planned coding workspaces">
      {tracks.map(({ id, name, Icon }) => <Tabs.Trigger key={id} value={id} data-track={id} className={styles.trackTrigger}>
        <Icon aria-hidden="true" className="size-5 shrink-0" />{name}
      </Tabs.Trigger>)}
    </Tabs.List>
    {tracks.map(({ id, name, classes, projects, example, concepts }) => <Tabs.Content
      key={id} value={id} data-track={id} className={styles.trackPanel}>
      <div className={styles.trackCopy}>
        <p className={styles.trackClass}>{classes}</p>
        <h3>{name}</h3>
        <p>{example}</p>
        <ul aria-label="What learners can practice">{concepts.map(concept => <li key={concept}>{concept}</li>)}</ul>
      </div>
      <ProjectExamples workspace={name} projects={projects} />
    </Tabs.Content>)}
  </Tabs.Root>;
}
