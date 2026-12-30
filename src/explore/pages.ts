// The Explore set, in the order of the rail. Add a page here once it exists.
export interface Page {
  id: string;
  name: string;
  icon: 'ring' | 'bridge' | 'coast' | 'machine' | 'network' | 'line' | 'digits' | 'poster' | 'camera' | 'tape' | 'car' | 'map';
  /** One line for the hub and the home page. */
  text: string;
}
export const PAGES: Page[] = [
  { id: 'hangar', name: 'Orbital hangar', icon: 'car', text: 'My Mazda3 in a spaceship. Six cabins hold my résumé, and the car drives to each.' },
  { id: 'campus', name: 'Ring Road', icon: 'ring', text: 'The UVic campus on a turntable. One lap is seven years.' },
  { id: 'coasts', name: 'Two coasts', icon: 'coast', text: 'The Pearl River and Victoria at one scale. A gantry turns one into the other.' },
  { id: 'bridge', name: 'The bridge', icon: 'bridge', text: 'Zhuhai to Hong Kong by coach: three bridges, two islands, one tunnel.' },
  { id: 'machines', name: 'Six machines', icon: 'machine', text: 'A vehicle, a debarker, a graphics card and three more, to turn and take apart.' },
  { id: 'network', name: 'Sea network', icon: 'network', text: 'Sixteen sensors, one buoy, all talking by sound. Flood it, then try to stop the flood.' },
  { id: 'line', name: 'Production line', icon: 'line', text: 'A line that builds circuit boards. Change it over, then make the stop shorter.' },
  { id: 'digits', name: 'Nearest digits', icon: 'digits', text: 'Draw a digit. Four thousand others are sorted by how close they are, and the nearest vote.' },
  { id: 'posters', name: 'Posters', icon: 'poster', text: 'Nine sheets in two inks each, hanging on a line, the front one for my game Liuxi. Every one has a part that moves.' },
  { id: 'scenes', name: 'Viewfinder', icon: 'camera', text: 'All of it through one camera: six places, seven blades, four kinds of film, and pictures to keep.' },
  { id: 'teleprinter', name: 'Teleprinter', icon: 'tape', text: 'It types my latest posts at telex speed, with a row of holes in the tape for every letter.' },
  { id: 'earth', name: 'Earth Online', icon: 'map', text: 'The places I have explored so far in Earth Online, on a globe you can turn, with the routes between them.' },
];
export const href = (id: string) => `/explore/${id}/`;
