import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Booking } from '../models/Booking.js';
import { Media } from '../models/Media.js';
import { Review } from '../models/Review.js';
import { Tour } from '../models/Tour.js';
import { User } from '../models/User.js';
import { recalculateTourRating } from '../routes/reviews.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SEEDED_TOURS = [
  // --- North & Himalayas (India — 4) ---
  {
    title: 'Ladakh High Passes & Pangong',
    destination: 'Leh & Nubra, Ladakh, India',
    category: 'Alpine',
    region: 'North & Himalayas',
    bestSeason: 'Jun – Sep',
    startingPoint: 'Leh Airport (IXL)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 34500,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1653844573020-71f77a0ccb8c?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Acclimatized trans-Himalayan expedition crossing Khardung La into Nubra sand dunes and Pangong Tso.',
    description:
      'Designed around gradual altitude acclimatization, this six-day Ladakh journey balances Leh monastery walks, apricot orchards in Nubra Valley, and quiet dawn hours along the mineral-blue shore of Pangong Tso. Travel with local Ladakhi driver-guides in small-group comfort.',
    highlights: [
      'Two full acclimatization days in Leh with Thiksey morning prayers',
      'Cross Khardung La pass into Hunder dunes and Diskit Monastery',
      'Lakeside eco-camp stay overlooking Pangong Tso',
      'Home-cooked Ladakhi dinner with a local family in Stok village',
    ],
    inclusions: [
      '5 nights heritage guesthouse & lakeside eco-camp',
      'Daily breakfast & home-cooked Ladakhi dinners',
      'Dedicated Innova/Tempo SUV with local Ladakhi driver-guide',
      'Inner Line Permits & emergency oxygen cylinder',
    ],
    itinerary: [
      { day: 1, title: 'Arrive in Leh & Slow Acclimatization', details: 'Airport pickup, rest at a sunlit heritage guesthouse, and gentle late-afternoon walk to Shanti Stupa.' },
      { day: 2, title: 'Indus Valley Monasteries', details: 'Dawn visit to Thiksey Monastery, Hemis museum walk, and afternoon tea overlooking Stok Kangri.' },
      { day: 3, title: 'Khardung La to Nubra Valley', details: 'Ascend Khardung La pass and descend into the Shyok river valley for dusk at Hunder sand dunes.' },
      { day: 4, title: 'Turtuk Border Village & Apricot Orchards', details: 'Day excursion to Balti stone-walled lanes and glacial streams before returning to Nubra.' },
      { day: 5, title: 'Shyok River Route to Pangong Tso', details: 'Follow the dramatic river gorge east to Pangong Lake for sunset color shifts across the ridges.' },
      { day: 6, title: 'Chang La Pass & Return to Leh', details: 'Morning lakeside coffee, scenic crossing of Chang La, and farewell dinner in Leh old town.' },
    ],
  },
  {
    title: 'Spiti Valley & Chandratal High Road',
    destination: 'Manali & Kaza, Himachal Pradesh, India',
    category: 'Alpine',
    region: 'North & Himalayas',
    bestSeason: 'Jun – Oct',
    startingPoint: 'Manali Volvo Stand / Bhuntar (KUU)',
    durationDays: 7,
    maxGroupSize: 10,
    pricePerPerson: 38500,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1653844573020-71f77a0ccb8c?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'High-desert Tibetan Buddhist valleys, cliffside Key Monastery, and alpine camping beside Chandratal Lake.',
    description:
      'Cross the Atal Tunnel and Kunzum Pass into Himachal’s stark cold-desert Spiti basin. Spend unhurried days walking fossil-rich Langza plateaus, sharing butter tea in Mudh village, and watching starlight reflect over crescent-shaped Chandratal.',
    highlights: [
      'Dawn chanting and rooftop views at centuries-old Key Monastery',
      'Village homestays in Langza and Mudh inside Pin Valley National Park',
      'High-altitude stargazing camp near Chandratal glacial lake',
      'Fossil trail walk and postcard stop at Hikkim’s 4,440 m post office',
    ],
    inclusions: [
      '6 nights boutique stays, village homestays & Chandratal tented camp',
      'Breakfast & home-style Spitian dinners',
      '4x4 mountain vehicle & local Spitian expedition leader',
      'Monastery entry fees & wildlife sanctuary permits',
    ],
    itinerary: [
      { day: 1, title: 'Manali to Old Cedar Orchards', details: 'Arrive in Manali, gear check, and gentle walk through Vashisht stone alleys and pine trails.' },
      { day: 2, title: 'Atal Tunnel & Kunzum Pass to Kaza', details: 'Follow the Chandra river valley over Kunzum La into Spiti’s wide gravel floodplains.' },
      { day: 3, title: 'Key Monastery & Kibber Cliff Villages', details: 'Morning tea with monks at Key Gompa, Chicham suspension bridge crossing, and ibex spotting.' },
      { day: 4, title: 'Langza, Komic & Hikkim Plateau', details: 'Send postcards from Hikkim and walk fossil ridges beneath Chau Chau Kang Nilda peak.' },
      { day: 5, title: 'Pin Valley & Mudh Stone Lanes', details: 'Drive into green-ochre Pin Valley for a quiet river trail and family-cooked thukpa.' },
      { day: 6, title: 'Tabo Murals & Chandratal Camp', details: 'Morning visit to Tabo’s 1,000-year-old clay murals before pitching dusk tents near Chandratal.' },
      { day: 7, title: 'Lake Reflection Walk & Return to Manali', details: 'Sunrise circuit along Chandratal’s turquoise shore and scenic descent back to Manali.' },
    ],
  },
  {
    title: 'Kashmir Alpine Lakes & Gulmarg Meadow',
    destination: 'Srinagar, Pahalgam & Gulmarg, Kashmir, India',
    category: 'Alpine',
    region: 'North & Himalayas',
    bestSeason: 'Apr – Oct',
    startingPoint: 'Srinagar Airport (SXR)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 36000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1614056965546-42fbe24eb36c?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Cedar-carved Dal Lake houseboats, Lidder river pine trails in Pahalgam, and high Apharwat alpine meadows.',
    description:
      'A calm Kashmir circuit focused on quiet back-lagoon shikara mornings, shepherd meadows above Pahalgam, and slow alpine walks from Gulmarg’s timber chalets. Designed around local Kashmiri culinary hospitality and craft studios.',
    highlights: [
      'Dawn floating vegetable market cruise across Nigeen and Dal backwaters',
      'Guided cedar-forest day walk through Aru and Betaab valleys',
      'Gulmarg Gondola ascent toward Apharwat snowline ridge',
      'Traditional Kashmiri Wazwan supper & walnut-wood craft studio visit',
    ],
    inclusions: [
      '5 nights heritage houseboat & alpine timber cottages',
      'Daily breakfast, kahwa tea & regional dinners',
      'Private valley transfers & licensed Kashmiri mountain guide',
      'Morning shikara circuit & Gondola Phase 1 tickets',
    ],
    itinerary: [
      { day: 1, title: 'Srinagar Arrival & Nigeen Dusk', details: 'Check into a quiet cedar houseboat on Nigeen Lake and enjoy saffron kahwa at sunset.' },
      { day: 2, title: 'Floating Market & Mughal Terraces', details: 'Dawn boat ride through lotus canals, Shah Hamdan mosque walk, and Nishat garden.' },
      { day: 3, title: 'Drive to Pahalgam & Aru Valley', details: 'Follow the Lidder river past saffron fields in Pampore to pine meadows in Aru.' },
      { day: 4, title: 'Baisaran Ridge Trail & Riverside Rest', details: 'Half-day pony-free ridge walk through spruce forests with packed picnic lunch.' },
      { day: 5, title: 'Gulmarg Alpine Meadow & Apharwat', details: 'Transfer to Gulmarg and ride up into high-altitude wildflower slopes.' },
      { day: 6, title: 'Morning Meadow Walk & Srinagar Transfer', details: 'Unhurried breakfast overlooking Pir Panjal peaks before airport drop-off.' },
    ],
  },
  {
    title: 'Rishikesh & Garhwal Forest Wellness',
    destination: 'Rishikesh & Tehri Foothills, Uttarakhand, India',
    category: 'Wellness',
    region: 'North & Himalayas',
    bestSeason: 'Sep – Apr',
    startingPoint: 'Dehradun Airport (DED) / Haridwar',
    durationDays: 5,
    maxGroupSize: 10,
    pricePerPerson: 26500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1717344196510-b5b5ecb27d26?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Sal-forest breathwork retreats above the Ganga, silent waterfall walks, and sattvic Garhwali kitchens.',
    description:
      'Set tucked away above the main town bustle in forested Himalayan foothills, this five-day restorative stay pairs morning hatha yoga and river meditation with gentle ridge hikes, Ayurvedic consultations, and seasonal mountain cooking.',
    highlights: [
      'Daily sunrise breathwork and restorative yoga overlooking forested gorges',
      'Guided sal-forest trail walk to hidden Garhwal waterfalls',
      'Sattvic millet-and-herb culinary session with local mountain cooks',
      'Quiet dusk Ganga aarti from a secluded riverside sandbank',
    ],
    inclusions: [
      '4 nights eco-forest wellness sanctuary',
      'All sattvic vegetarian meals & herbal infusions',
      'Daily guided yoga, meditation & forest walks',
      'Dehradun airport or Haridwar rail transfers',
    ],
    itinerary: [
      { day: 1, title: 'Foothills Arrival & Forest Orientation', details: 'Transfer up from Dehradun into cedar-lined hills and evening sound-bath rest.' },
      { day: 2, title: 'Sunrise Yoga & Waterfall Ridge Walk', details: 'Morning pranayama followed by a shaded trek to Neer Gaddu upper cascades.' },
      { day: 3, title: 'Ayurvedic Workshop & River Silence', details: 'Afternoon herbal poultice workshop and quiet contemplation by the emerald Ganga.' },
      { day: 4, title: 'Kunjapuri Dawn & Garhwali Kitchen', details: 'Early ridge sunrise facing snowy Garhwal peaks and hands-on lunch preparation.' },
      { day: 5, title: 'Closing Meditation & Departure', details: 'Morning stretch, farewell herbal tea, and onward transfer.' },
    ],
  },

  // --- Coast & Islands (India — 3) ---
  {
    title: 'Goa Coast & Heritage Latitudes',
    destination: 'South Goa, India',
    category: 'Coastal',
    region: 'Coast & Islands',
    bestSeason: 'Nov – Mar',
    startingPoint: 'Dabolim (GOI) / Mopa (GOX)',
    durationDays: 4,
    maxGroupSize: 12,
    pricePerPerson: 16500,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1614082242765-7c98ca0f3df3?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1734365584353-4b2d06faec64?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Palm-lined coves of Palolem and Agonda paired with Indo-Portuguese heritage walks in Chandor.',
    description:
      'South Goa at an unhurried tempo: sunrise sea kayaking off quiet crescent beaches, bicycle rides past laterite manor houses, and coastal Konkani seafood dinners under swaying palms.',
    highlights: [
      'Guided sunrise kayak along Palolem and Butterfly Island coves',
      'Architecture walk through centuries-old Chandor mansions',
      'Spice farm lunch and feni tasting in Quepem foothills',
      'Sunset cliff walk at Cabo de Rama fort',
    ],
    inclusions: [
      '3 nights boutique beach cottages in Agonda',
      'Daily coastal breakfast & 2 Konkani dinners',
      'Sunrise sea-kayak gear & Chandor heritage guide',
      'Air-conditioned South Goa transfers',
    ],
    itinerary: [
      { day: 1, title: 'Arrival in South Goa & Agonda Dusk', details: 'Check into coastal cottages steps from the sand and gather for a beachside Konkani thali.' },
      { day: 2, title: 'Sunrise Kayaking & Cabo de Rama', details: 'Paddle calm morning waters near Butterfly Island before an afternoon fort walk above the Arabian Sea.' },
      { day: 3, title: 'Chandor Mansions & Quepem Spice Farm', details: 'Explore Indo-Portuguese courtyards and enjoy an organic garden lunch inland.' },
      { day: 4, title: 'Palolem Morning Swim & Departure', details: 'Unforced coastal breakfast and transfer to Dabolim or Mopa airport.' },
    ],
  },
  {
    title: 'Andaman Havelock & Neil Coral Reefs',
    destination: 'Port Blair & Havelock, Andaman, India',
    category: 'Coastal',
    region: 'Coast & Islands',
    bestSeason: 'Nov – Apr',
    startingPoint: 'Port Blair Airport (IXZ)',
    durationDays: 5,
    maxGroupSize: 12,
    pricePerPerson: 41000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1579317261369-4dd7d87020a9?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Coral-shelf snorkeling at Elephant Beach, rainforest trails on Havelock, and slow tides on Neil Island.',
    description:
      'Skip rushed island-hopping ferries for an unhurried five-day Andaman crossing. Swim above clear fringing reefs with a marine naturalist, walk quiet mahua-lined trails to Radhanagar at sunset, and cycle past paddy fields on Neil Island.',
    highlights: [
      'Marine-naturalist guided snorkel over Havelock’s vibrant coral gardens',
      'Twilight bioluminescence sea-kayak through mangrove creeks',
      'Sunset stroll along Radhanagar’s sweeping white-sand crescent',
      'Bicycle exploration of Neil Island’s natural rock bridge and Bharatpur lagoon',
    ],
    inclusions: [
      '4 nights island eco-resorts in Havelock & Neil',
      'Inter-island high-speed catamaran tickets',
      'Guided reef snorkeling & twilight mangrove kayak',
      'Daily island breakfast & Port Blair airport transfers',
    ],
    itinerary: [
      { day: 1, title: 'Port Blair Heritage & Cellular Jail', details: 'Arrive in Port Blair, coastal promenade walk, and evening heritage visit.' },
      { day: 2, title: 'Catamaran to Havelock & Radhanagar', details: 'Morning sea crossing to Swaraj Dweep and dusk swim at Radhanagar Beach.' },
      { day: 3, title: 'Elephant Beach Reef & Night Kayak', details: 'Boat out for reef snorkeling followed by a quiet evening paddle beneath dark skies.' },
      { day: 4, title: 'Neil Island Natural Bridge & Lagoons', details: 'Morning ferry to Shaheed Dweep for low-tide coral pools and Laxmanpur sunset.' },
      { day: 5, title: 'Return Ferry to Port Blair', details: 'Morning swim at Bharatpur before ferry back to Port Blair airport.' },
    ],
  },
  {
    title: 'Gokarna & Karwar Quiet Coves',
    destination: 'Gokarna & Karwar, Karnataka, India',
    category: 'Coastal',
    region: 'Coast & Islands',
    bestSeason: 'Oct – Mar',
    startingPoint: 'Goa Dabolim (GOI) / Hubli (HBX)',
    durationDays: 4,
    maxGroupSize: 12,
    pricePerPerson: 17500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1734365584353-4b2d06faec64?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Headland footpath hikes linking Gokarna’s secluded bays, Mirjan Fort laterite walls, and Kali river mangroves.',
    description:
      'Trace the rugged Konkan-Karavali shoreline on foot and by wooden skiff. Walk cliff-top footpaths connecting Kudle, Om, Half Moon, and Paradise beaches before drifting through quiet Kali river estuaries at Karwar.',
    highlights: [
      'Guided five-beach coastal headland trail from Belekan to Kudle',
      'Morning walk through moss-draped 16th-century Mirjan Fort',
      'Mangrove boardwalk and estuary birding near Karwar',
      'Wood-fired Karavali coastal dinner overlooking the Arabian Sea',
    ],
    inclusions: [
      '3 nights cliffside beach cottages',
      'Daily breakfast & 2 Karavali coastal suppers',
      'Guided headland hike & estuary boat ride',
      'Private coastal transfers from Goa/Hubli',
    ],
    itinerary: [
      { day: 1, title: 'Arrive in Gokarna & Kudle Dusk', details: 'Settle into hilltop cottages and watch fishing catamarans return at sunset.' },
      { day: 2, title: 'Headland Trail Across Four Coves', details: 'Hike shaded coastal paths from Om Beach through Half Moon to secluded Paradise Cove.' },
      { day: 3, title: 'Mirjan Fort & Kali Estuary', details: 'Morning heritage stop at Mirjan Fort followed by tranquil mangrove canoeing in Karwar.' },
      { day: 4, title: 'Temple Town Walk & Departure', details: 'Early walk past ancient granite lanes and brass-lamp shops before transfer.' },
    ],
  },

  // --- Rajasthan & West (India — 3) ---
  {
    title: 'Thar Desert & Jaisalmer Forts',
    destination: 'Jodhpur & Jaisalmer, Rajasthan, India',
    category: 'Desert',
    region: 'Rajasthan & West',
    bestSeason: 'Oct – Mar',
    startingPoint: 'Jodhpur Airport (JDH)',
    durationDays: 5,
    maxGroupSize: 12,
    pricePerPerson: 24000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1633319755208-26bef3342d34?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Honey-sandstone havelis, blue-washed Jodhpur alleys, and quiet stargazing camps on Sam dunes.',
    description:
      'Experience the living desert architecture of western Rajasthan. Walk Mehrangarh’s ramparts with a conservationist, explore carved sandstone havelis inside Jaisalmer Fort, and sleep out beneath clear Thar skies.',
    highlights: [
      'Sunrise heritage walk through Jodhpur’s blue old quarter and stepwells',
      'Private storyteller tour of Jaisalmer’s living golden fort and Patwon Haveli',
      'Dusk camel excursion to remote non-touristy Thar sand ridges',
      'Rajasthani folk music and hearth-baked baati dinner under the stars',
    ],
    inclusions: [
      '4 nights heritage havelis & luxury desert camp',
      'Daily breakfast & desert camp dinner',
      'Fort monument entries & local conservationist walk',
      'Private AC vehicle between Jodhpur and Jaisalmer',
    ],
    itinerary: [
      { day: 1, title: 'Jodhpur Stepwells & Clock Tower', details: 'Explore Toorji Ka Jhalra stepwell, spice bazaars, and rooftop views of Mehrangarh Fort.' },
      { day: 2, title: 'Mehrangarh & Drive Across the Thar', details: 'Morning fort museum tour and afternoon drive west across scrublands to Jaisalmer.' },
      { day: 3, title: 'Golden Fort & Carved Havelis', details: 'Walk narrow sandstone lanes, Jain temples, and Gadisar Lake pavilions.' },
      { day: 4, title: 'Kuldhara Ruins & Desert Camp', details: 'Afternoon ride out to sweeping dunes for sunset tea and open-sky stargazing.' },
      { day: 5, title: 'Desert Sunrise & Return', details: 'Early dune coffee before transfer to Jaisalmer station or airport.' },
    ],
  },
  {
    title: 'Rann of Kutch White Salt & Craft Trails',
    destination: 'Bhuj & Dhordo, Gujarat, India',
    category: 'Desert',
    region: 'Rajasthan & West',
    bestSeason: 'Nov – Feb',
    startingPoint: 'Bhuj Airport (BHJ) / Station',
    durationDays: 4,
    maxGroupSize: 12,
    pricePerPerson: 22500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1670923331633-be262e035a9a?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Moonlit white salt flats of Dhordo paired with Ajrakh block-printing and copper-bell artisans.',
    description:
      'Travel across Kutch’s living craft villages before stepping onto the vast crystalline horizon of the Great Rann. Meet master Ajrakh dyers in Ajrakhpur, Roghan painters in Nirona, and stay in mud-walled bhunga cottages near the salt marsh.',
    highlights: [
      'Sunset and moonrise walk across the crystalline Great Rann of Kutch',
      'Hands-on natural indigo Ajrakh printing session in Ajrakhpur',
      'Studio visits to copper-bell makers and Roghan painters in Nirona',
      'Drive along the surreal Road to Heaven across Khadir Bet',
    ],
    inclusions: [
      '3 nights traditional mud bhunga cottages',
      'All regional Kutchi meals & evening folk recital',
      'Ajrakh natural-dye workshop & Rann entry permits',
      'Private Bhuj transfers & craft historian escort',
    ],
    itinerary: [
      { day: 1, title: 'Bhuj Palaces & Ajrakhpur Studios', details: 'Explore Aina Mahal courtyard carvings and afternoon natural-dye block printing.' },
      { day: 2, title: 'Nirona Craft Village to Dhordo', details: 'Meet Rogan and lacquer artisans before sunset over the white salt flats.' },
      { day: 3, title: 'Road to Heaven & Dholavira Ruins', details: 'Cross the salt lake causeway to Harappan reservoirs at Dholavira.' },
      { day: 4, title: 'Hodka Embroidery & Bhuj Departure', details: 'Morning mirror-work craft stop and return transfer to Bhuj.' },
    ],
  },
  {
    title: 'Udaipur Lakes & Kumbhalgarh Heritage',
    destination: 'Udaipur & Kumbhalgarh, Rajasthan, India',
    category: 'Heritage',
    region: 'Rajasthan & West',
    bestSeason: 'Oct – Mar',
    startingPoint: 'Udaipur Airport (UDR)',
    durationDays: 4,
    maxGroupSize: 10,
    pricePerPerson: 25000,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1571586474585-eb06b013a79d?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1633319755208-26bef3342d34?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Marble ghats of Lake Pichola, Aravalli hill forts, and carved marble Jain sanctuaries at Ranakpur.',
    description:
      'An architectural journey through Mewar’s lake palaces and mountain citadels. Begin with dawn walks along Udaipur’s old city stepwells, cross the Aravalli hills to Kumbhalgarh’s 36-kilometre fortress wall, and linger beneath Ranakpur’s 1,444 carved columns.',
    highlights: [
      'Early-morning Lake Pichola boat crossing before city crowds gather',
      'Private miniature-painting studio demonstration in old Udaipur',
      'Sunset rampart walk atop Kumbhalgarh’s Aravalli hill fort',
      'Guided architectural study of Ranakpur’s 15th-century marble pillars',
    ],
    inclusions: [
      '3 nights lake-facing heritage havelis',
      'Daily breakfast & Mewari courtyard dinner',
      'Monument entries, Pichola boat ride & heritage guide',
      'Private AC transfers across Udaipur & Kumbhalgarh',
    ],
    itinerary: [
      { day: 1, title: 'Lake Pichola & Old City Ghats', details: 'Arrive in Udaipur, check into a lakeside haveli, and walk Jagdish Temple lanes at dusk.' },
      { day: 2, title: 'City Palace & Miniature Art Ateliers', details: 'Morning palace museum tour, lakeside boat crossing, and afternoon pigment workshop.' },
      { day: 3, title: 'Ranakpur Marble & Kumbhalgarh Wall', details: 'Cross wooded Aravalli passes to Ranakpur and climb Kumbhalgarh fort by sunset.' },
      { day: 4, title: 'Sajjangarh Ridge & Departure', details: 'Morning hilltop views over Fateh Sagar before transfer to Udaipur airport.' },
    ],
  },

  // --- South & Backwaters (India — 3) ---
  {
    title: 'Kerala Spice Hills & Backwaters',
    destination: 'Munnar & Alleppey, Kerala, India',
    category: 'Culinary',
    region: 'South & Backwaters',
    bestSeason: 'Sep – Mar',
    startingPoint: 'Kochi Airport (COK)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 29500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1560239069-e3225e68267a?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'From misty cardamom hills in Munnar to slow wooden kettuvallam cruises through Alleppey canals.',
    description:
      'Follow the historic spice trail down the Western Ghats. Learn heirloom Syrian Christian and Malabar recipes in home kitchens before drifting across palm-fringed Vembanad lagoons.',
    highlights: [
      'Guided estate walk through high-altitude Munnar tea ridges',
      'Hands-on spice blending and appam cooking session in Thekkady',
      'Overnight private wooden houseboat cruise in Alleppey backwaters',
      'Heritage twilight walk in Fort Kochi near the Chinese fishing nets',
    ],
    inclusions: [
      '5 nights plantation bungalows, houseboat & Fort Kochi heritage stay',
      'Daily breakfast & all meals aboard Alleppey houseboat',
      'Spice estate walk, culinary workshop & shikara canoe trip',
      'Private AC sedan/SUV from Kochi Airport',
    ],
    itinerary: [
      { day: 1, title: 'Kochi to Munnar Cloud Hills', details: 'Drive up winding waterfall roads into cool tea country and settle into a plantation bungalow.' },
      { day: 2, title: 'Tea Tasting & Eravikulam Ridge', details: 'Morning trek along misty grasslands and afternoon single-origin tea tasting.' },
      { day: 3, title: 'Cardamom Trails & Cooking Workshop', details: 'Walk through pepper and cardamom groves followed by a wood-fire culinary evening.' },
      { day: 4, title: 'Descent to Alleppey Backwaters', details: 'Board a hand-built kettuvallam boat and glide past toddy tappers and paddy islands.' },
      { day: 5, title: 'Canoe Canals & Fort Kochi', details: 'Sunrise shikara canoe ride through narrow village canals before driving to historic Fort Kochi.' },
      { day: 6, title: 'Jew Town Spice Market & Departure', details: 'Morning café stop in Mattancherry and airport drop-off.' },
    ],
  },
  {
    title: 'Coorg Coffee Estates & Kabini Wildlife',
    destination: 'Madikeri & Kabini, Karnataka, India',
    category: 'Wildlife',
    region: 'South & Backwaters',
    bestSeason: 'Oct – May',
    startingPoint: 'Mysuru (MYQ) / Bengaluru (BLR)',
    durationDays: 4,
    maxGroupSize: 10,
    pricePerPerson: 28500,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1620809764900-f076a4ea5710?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1675296098616-53e3d4a1dd57?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Shade-grown Kodagu coffee trails paired with Nagarhole jeep and Kabini river boat safaris.',
    description:
      'Trace the forested foothills of the Western Ghats from mist-wrapped Coorg coffee estates down to the Kabini river basin. Track Asian elephants, gaur, and big cats alongside veteran forest naturalists, then unwind with single-estate pour-over tastings.',
    highlights: [
      'Shade-grown arabica & cardamom plantation walk in Kodagu',
      'Two naturalist-led safaris across Nagarhole & Kabini riverbanks',
      'Kodava home-style pork/mushroom pandi curry kitchen supper',
      'Dawn birding along mossy Western Ghats shola streams',
    ],
    inclusions: [
      '3 nights estate heritage bungalow & Kabini jungle lodge',
      'All meals during Kabini stay & daily Coorg breakfast',
      '2 shared forest safari permits (jeep & river boat)',
      'Estate coffee cupping & private transfers',
    ],
    itinerary: [
      { day: 1, title: 'Coffee Estates of Kodagu', details: 'Arrive among pepper-draped silver oaks for an afternoon estate walk and coffee roasting demo.' },
      { day: 2, title: 'Shola Forest & Descent to Kabini', details: 'Morning birding trail before driving south to Nagarhole buffer forest by dusk.' },
      { day: 3, title: 'Dawn Jeep Safari & River Boat', details: 'Morning forest track drive and afternoon boat safari scanning elephants along the Kabini banks.' },
      { day: 4, title: 'Final Morning Safari & Return', details: 'Early wildlife outing followed by breakfast and transfer to Mysuru or Bengaluru.' },
    ],
  },
  {
    title: 'Hampi Boulders & Badami Cave Heritage',
    destination: 'Hampi & Badami, Karnataka, India',
    category: 'Heritage',
    region: 'South & Backwaters',
    bestSeason: 'Oct – Feb',
    startingPoint: 'Hubli Airport (HBX) / Hospet Rail',
    durationDays: 4,
    maxGroupSize: 12,
    pricePerPerson: 21000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1670165184224-85d9145f614f?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Vijayanagara granite temple colonnades, Tungabhadra coracle crossings, and 6th-century Chalukya cliff caves.',
    description:
      'Walk among surreal granite boulder fields that sheltered the Vijayanagara Empire, cross the Tungabhadra in woven bamboo coracles, and trace early Indian stone temple evolution from Badami’s red sandstone cliffs to Pattadakal.',
    highlights: [
      'Sunrise ascent up Matanga Hill overlooking Hampi’s granite valley',
      'Architectural tour of Vittala stone chariot and royal enclosures',
      'Traditional bamboo coracle crossing on the Tungabhadra river',
      '6th-century rock-cut cave temples at Badami & Pattadakal UNESCO site',
    ],
    inclusions: [
      '3 nights heritage boulders lodge & courtyard guesthouse',
      'Daily breakfast & traditional North Karnataka jolada rotti dinner',
      'ASI archaeological guide & coracle river crossing',
      'Private AC transfers between Hampi and Badami',
    ],
    itinerary: [
      { day: 1, title: 'Hampi Arrival & Hemakuta Sunset', details: 'Explore Virupaksha bazaar colonnades and watch dusk fall across Hemakuta granite shrines.' },
      { day: 2, title: 'Vittala Temple & Coracle Crossing', details: 'Morning walk through riverside ruins, musical pillars, and royal elephant stables.' },
      { day: 3, title: 'Drive to Pattadakal & Badami Caves', details: 'Trace Chalukyan sandstone shrines and climb Badami’s red-cliff caves above Agastya Lake.' },
      { day: 4, title: 'Aihole Temples & Departure', details: 'Morning visit to early stone experiments at Aihole before Hubli transfer.' },
    ],
  },

  // --- Heritage & East (India — 3) ---
  {
    title: 'Varanasi Ghats & Sarnath Dawn Boats',
    destination: 'Varanasi, Uttar Pradesh, India',
    category: 'Heritage',
    region: 'Heritage & East',
    bestSeason: 'Oct – Mar',
    startingPoint: 'Varanasi Airport (VNS)',
    durationDays: 3,
    maxGroupSize: 12,
    pricePerPerson: 15500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1561359313-0639aad49ca6?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Oar-powered sunrise boats along the Ganga ghats, Banarasi silk looms, and quiet ruins at Sarnath.',
    description:
      'An intimate three-day cultural immersion led by Banaras historians and classical music chroniclers. Drift past sandstone steps at first light, visit family handloom ateliers in Madanpura, and spend an unhurried afternoon at Sarnath’s deer park.',
    highlights: [
      'Private wooden rowboat along 84 ghats at sunrise and twilight',
      'Heritage walk through Viswanath Gali and centuries-old akharas',
      'Handloom silk weaving studio visit in old Madanpura',
      'Guided archaeology walk through Sarnath stupas and museum',
    ],
    inclusions: [
      '2 nights restored riverside haveli',
      'Daily breakfast & Banarasi street-food tasting',
      'Sunrise & sunset private wooden rowboats',
      'Sarnath guide & Varanasi airport transfers',
    ],
    itinerary: [
      { day: 1, title: 'Ghat Arrival & Evening Ganga Aarti', details: 'Check into a restored riverside haveli and watch dusk lamps from a quiet moored boat.' },
      { day: 2, title: 'Dawn Rowboat, Weavers & Sarnath', details: 'Early river circuit from Assi to Manikarnika, breakfast kachoris, silk weavers, and Sarnath afternoon.' },
      { day: 3, title: 'Morning Raga Recital & Departure', details: 'Private morning sitar or bansuri listening session before onward airport transfer.' },
    ],
  },
  {
    title: 'Old Delhi & Amritsar Kitchen Trail',
    destination: 'Delhi & Amritsar, Punjab, India',
    category: 'Culinary',
    region: 'Heritage & East',
    bestSeason: 'Oct – Mar',
    startingPoint: 'New Delhi (DEL)',
    durationDays: 4,
    maxGroupSize: 10,
    pricePerPerson: 21500,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1786945382689-01bff9052dfc?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Dawn parathas in Shahjahanabad, spice markets of Khari Baoli, and Amritsari tandoor heritage.',
    description:
      'A four-day culinary chronicle linking Mughal-era Old Delhi lanes with Punjab’s slow-simmered dhabas and community kitchens. Walk with food historians, roast spices in heritage courtyards, and volunteer at the Golden Temple’s langar hall.',
    highlights: [
      'Guided dawn tasting walk through Chandni Chowk and Khari Baoli spice bazaar',
      'Home-style Old Delhi kayastha supper in a restored haveli',
      'Shatabdi morning train to Amritsar and Golden Temple langar visit',
      'Evening kulcha, lassi, and tandoori trail through Amritsar old bazaars',
    ],
    inclusions: [
      '3 nights boutique havelis in Old Delhi & Amritsar',
      'All guided tasting walks & haveli courtyard supper',
      'Reserved AC Chair Car Shatabdi rail tickets',
      'Culinary historian host throughout the trail',
    ],
    itinerary: [
      { day: 1, title: 'Shahjahanabad Dawn & Spice Bazaar', details: 'Taste bedmi poori, walk Khari Baoli’s wholesale spice roofs, and explore Jama Masjid lanes.' },
      { day: 2, title: 'Nizamuddin, Bakeries & Haveli Supper', details: 'Afternoon tea-bakery trail and multi-course courtyard dinner with a Delhi culinary chronicler.' },
      { day: 3, title: 'Express Rail to Amritsar & Golden Temple', details: 'Arrive by noon, visit Harmandir Sahib at dusk, and savor crisp wood-fired kulchas.' },
      { day: 4, title: 'Morning Lassi, Heritage Walk & Departure', details: 'Early-morning walk through Katra Jaimal Singh bazaars before evening flight or train.' },
    ],
  },
  {
    title: 'Kaziranga Rhinos & Majuli River Island',
    destination: 'Kaziranga & Majuli, Assam, India',
    category: 'Wildlife',
    region: 'Heritage & East',
    bestSeason: 'Nov – Apr',
    startingPoint: 'Guwahati (GAU) / Jorhat (JRH)',
    durationDays: 5,
    maxGroupSize: 10,
    pricePerPerson: 33000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1675296098616-53e3d4a1dd57?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Tall elephant-grass wetlands of Kaziranga paired with Brahmaputra ferries to Majuli’s mask-making monasteries.',
    description:
      'Witness the great Indian one-horned rhinoceros across Kaziranga’s alluvial floodplains before crossing the mighty Brahmaputra to Majuli—the world’s largest river island—home to centuries-old Vaishnavite satras and bamboo mask artisans.',
    highlights: [
      'Three safari drives across Kaziranga’s Central, Western & Eastern ranges',
      'Brahmaputra wooden ferry crossing to Majuli river island',
      'Mask-making workshop with Samaguri Satra monks',
      'Assamese mustard-fish & bamboo-shoot harvest lunch in a Mising village',
    ],
    inclusions: [
      '4 nights grassland eco-lodge & Majuli bamboo cottages',
      'Daily Assamese breakfast & 3 village dinners',
      '3 dedicated Kaziranga jeep safaris with forest naturalist',
      'Brahmaputra ferry crossings & Guwahati/Jorhat transfers',
    ],
    itinerary: [
      { day: 1, title: 'Guwahati to Kaziranga Grasslands', details: 'Scenic drive past tea gardens to your eco-lodge bordering the Central Range.' },
      { day: 2, title: 'Wetlands & Rhino Range Safaris', details: 'Morning and afternoon jeep tracks past hog deer, swamp buffalo, and one-horned rhinos.' },
      { day: 3, title: 'Eastern Range & Brahmaputra Ferry', details: 'Dawn birding near Agoratoli lagoons before crossing by ferry to Majuli Island.' },
      { day: 4, title: 'Majuli Satras & Mask Artisans', details: 'Cycle quiet island levees, visit Samaguri mask studios, and dine in a stilt Mising home.' },
      { day: 5, title: 'River Dawn & Jorhat Departure', details: 'Early sandbar walk overlooking the Brahmaputra before Jorhat airport transfer.' },
    ],
  },

  // --- Global (8) ---
  {
    title: 'Kyoto Temples & Uji Tea Houses',
    destination: 'Kyoto, Japan',
    category: 'Cultural',
    region: 'Global',
    bestSeason: 'Mar – May, Oct – Nov',
    startingPoint: 'Kyoto Station / Kansai (KIX)',
    durationDays: 7,
    maxGroupSize: 8,
    pricePerPerson: 168000,
    featured: true,
    coverImageUrl:
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Slow architectural mornings in Kyoto cedar temples paired with single-estate matcha tastings in Uji.',
    description:
      'Step away from rushed bus circuits into Kyoto’s quieter temple gardens, machiya townhouses, and Uji riverside tea estates. Guided by a cultural historian, each morning starts early before the crowds gather.',
    highlights: [
      'Early-morning walk through Arashiyama bamboo grove and Tenryu-ji',
      'Private stone-milling and matcha tasting with a fourth-generation Uji tea master',
      'Evening lantern walk through Gion and Pontocho backstreets',
      'Traditional kaiseki supper in a restored wooden machiya',
    ],
    inclusions: [
      '6 nights boutique ryokan & machiya townhouse stay',
      'Daily Japanese breakfast & 1 formal kaiseki supper',
      'Private Uji tea ceremony & temple entry passes',
      'ICOCA local rail pass & cultural historian guide',
    ],
    itinerary: [
      { day: 1, title: 'Kyoto Arrival & Kamo River Walk', details: 'Settle into your boutique ryokan and enjoy an orientation stroll along the Shirakawa canal.' },
      { day: 2, title: 'Higashiyama & Kiyomizu-dera Dawn', details: 'Walk cobbled Ninenzaka lanes at first light, followed by Ryozen Kannon and Kodai-ji gardens.' },
      { day: 3, title: 'Arashiyama Bamboo & Moss Temples', details: 'Cross Togetsukyo Bridge early, visit Otagi Nenbutsu-ji, and take a cedar boat along the Katsura.' },
      { day: 4, title: 'Uji Tea Estates & Byodo-in', details: 'Local train south to Uji for heritage tea blending and ceremonial whisking beside the Uji River.' },
      { day: 5, title: 'Philosopher’s Path & Ceramic Studios', details: 'Walk canal-side shrines from Nanzen-ji to Ginkaku-ji with a stop at a family kiln.' },
      { day: 6, title: 'Fushimi Sake District & Nishiki Market', details: 'Morning market tasting with a local chef and afternoon brewery cellar tour in Fushimi.' },
      { day: 7, title: 'Morning Zen Garden & Departure', details: 'Quiet sitting at Daitoku-ji sub-temples before onward Shinkansen transfer.' },
    ],
  },
  {
    title: 'Ubud Terraces & Balinese Kitchen',
    destination: 'Ubud, Bali, Indonesia',
    category: 'Wellness',
    region: 'Global',
    bestSeason: 'Apr – Oct',
    startingPoint: 'Denpasar Airport (DPS)',
    durationDays: 6,
    maxGroupSize: 12,
    pricePerPerson: 42000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1513415756790-2ac1db1297d0?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Emerald subak rice terraces, spring-temple purification rituals, and open-fire Balinese kitchen craft.',
    description:
      'Rooted in Bali’s ancient irrigation landscapes, this six-day residency pairs quiet walks above Tegallalang and Sidemen valleys with morning breathwork, spring-water purification rituals, and hands-on spice paste roasting.',
    highlights: [
      'Early-morning walk along uncrowded Jatiluwih and Tegallalang rice ridges',
      'Dawn market tour in Gianyar with a Balinese chef',
      'Full-day organic farm kitchen workshop making base gede spice pastes',
      'Water purification ritual at a quiet village spring temple',
    ],
    inclusions: [
      '5 nights teak garden villas in Ubud hills',
      'Daily tropical breakfast & farm kitchen feast',
      'Morning yoga sessions & Tirta Empul ritual',
      'Private Bali airport transfers & local guide',
    ],
    itinerary: [
      { day: 1, title: 'Arrive in Ubud & Campuhan Ridge Walk', details: 'Check into teak garden villas and enjoy a gentle sunset walk along the ridge trail.' },
      { day: 2, title: 'Gianyar Dawn Market & Kitchen', details: 'Source tropical greens and galangal at sunrise before cooking a six-dish Balinese feast.' },
      { day: 3, title: 'Subak Rice Terraces & Coffee Roastery', details: 'Guided morning walk through terraced paddies and Kintamani highland coffee tasting.' },
      { day: 4, title: 'Tirta Empul & Woodcarving Villages', details: 'Cultural morning at sacred springs followed by afternoon studio visits.' },
      { day: 5, title: 'Sidemen Valley Day Excursion', details: 'Cross eastern Bali valleys for weaving workshops and riverside lunch.' },
      { day: 6, title: 'Morning Yoga & Denpasar Transfer', details: 'Unrushed tropical fruit breakfast before airport transfer.' },
    ],
  },
  {
    title: 'Ha Long Bay & Hoi An Lanterns',
    destination: 'Hanoi & Hoi An, Vietnam',
    category: 'Coastal',
    region: 'Global',
    bestSeason: 'Feb – May, Sep – Nov',
    startingPoint: 'Hanoi Airport (HAN)',
    durationDays: 6,
    maxGroupSize: 12,
    pricePerPerson: 48000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1669819894338-53ab7afc6958?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Limestone karsts aboard a traditional wooden junk paired with lantern-lit Hoi An riverside streets.',
    description:
      'Two iconic Vietnamese coastlines linked effortlessly: glide past emerald limestone pillars in Bai Tu Long and Ha Long Bay before flying south to ochre merchant houses, tailors, and lantern boats in Hoi An.',
    highlights: [
      'Overnight cruise on a boutique wooden junk in quieter bay waters',
      'Kayaking into hidden sea lagoons and limestone caves',
      'Hanoi Old Quarter street-food walk and egg coffee tasting',
      'Bicycle ride to Tra Que herb gardens and evening Hoi An lantern release',
    ],
    inclusions: [
      '4 nights boutique hotels + 1 night wooden junk cabin',
      'All meals aboard bay cruise & daily breakfast',
      'Domestic flight Hanoi -> Da Nang',
      'Sea kayaking, Tra Que bicycles & street-food guide',
    ],
    itinerary: [
      { day: 1, title: 'Hanoi Old Quarter Food Walk', details: 'Explore French Quarter boulevards, Hoan Kiem Lake, and family-run bun cha stalls.' },
      { day: 2, title: 'Board Ha Long Bay Wooden Junk', details: 'Sail past towering karsts, kayak through emerald lagoons, and dine on deck.' },
      { day: 3, title: 'Bay Sunrise Tai Chi & Flight to Da Nang', details: 'Morning cave exploration followed by a short flight south to coastal Hoi An.' },
      { day: 4, title: 'Hoi An Ancient Town & Japanese Bridge', details: 'Walk yellow merchant shophouses, heritage assembly halls, and silk workshops.' },
      { day: 5, title: 'Tra Que Herb Farms & An Bang Beach', details: 'Cycle past rice fields to organic gardens with an afternoon coastal swim.' },
      { day: 6, title: 'Riverside Coffee & Departure', details: 'Morning drip coffee along the Thu Bon River before transfer to Da Nang airport.' },
    ],
  },
  {
    title: 'Swiss Alps Panoramic Rail',
    destination: 'Zermatt & Lucerne, Switzerland',
    category: 'Alpine',
    region: 'Global',
    bestSeason: 'Jun – Sep, Dec – Mar',
    startingPoint: 'Zurich Airport Rail (ZRH)',
    durationDays: 7,
    maxGroupSize: 10,
    pricePerPerson: 155000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1531743579253-fa8d52993ba5?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Car-free alpine villages, cogwheel ascents facing the Matterhorn, and glass-domed Swiss rail passes.',
    description:
      'Seamless rail precision across Switzerland’s dramatic high passes. Ride the Gornergrat cogwheel railway up toward the Matterhorn glacier, cross viaducts into Graubünden, and cruise Lake Lucerne by paddle steamer.',
    highlights: [
      'Swiss Travel Pass covering scenic panoramic routes and mountain cableways',
      'Gornergrat cogwheel climb to 3,089 m overlooking the Matterhorn',
      'Guided alpine wildflower hike down to Riffelsee glacial reflection lake',
      'Historic paddle steamer crossing on Lake Lucerne',
    ],
    inclusions: [
      '6 nights alpine chalets & lakeside hotels',
      '7-day Swiss Travel Pass + Glacier Express seat reservation',
      'Gornergrat & Mount Pilatus cogwheel tickets',
      'Daily Swiss breakfast & alpine cheese dairy tasting',
    ],
    itinerary: [
      { day: 1, title: 'Zurich to Lucerne Lakefront', details: 'Direct airport rail to Lucerne, Chapel Bridge walk, and lakeside dinner.' },
      { day: 2, title: 'Lake Lucerne Steamer & Mount Pilatus', details: 'Classic boat crossing followed by the steep cogwheel ascent above the central Alps.' },
      { day: 3, title: 'GoldenPass Line to Valais & Zermatt', details: 'Panoramic train journey past emerald valleys into car-free Zermatt.' },
      { day: 4, title: 'Gornergrat & Riffelsee Reflection Walk', details: 'Morning cogwheel ascent facing Monte Rosa and the Matterhorn pyramid.' },
      { day: 5, title: 'Glacier Express Route to Chur', details: 'Cross the Landwasser Viaduct and Oberalp Pass in panoramic observation carriages.' },
      { day: 6, title: 'Alpine Cheese Dairy & Old Town Walk', details: 'Visit a mountain cheesemaker and explore historic timbered squares.' },
      { day: 7, title: 'Morning Espresso & Zurich Airport Link', details: 'Direct Swiss Federal rail transfer straight to Zurich terminal.' },
    ],
  },
  {
    title: 'Cappadocia Valleys & Bosphorus Strait',
    destination: 'Istanbul & Göreme, Turkey',
    category: 'Cultural',
    region: 'Global',
    bestSeason: 'Apr – Jun, Sep – Oct',
    startingPoint: 'Istanbul Airport (IST)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 94000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1792173622608-d0b161c1fff8?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Volcanic tuff canyons and cave dwellings in Cappadocia paired with historic Bosphorus ferries in Istanbul.',
    description:
      'Contrast two timeless Anatolian landscapes: two days crossing Istanbul’s Asian and European shores by public ferry and spice bazaar alleys, followed by four days hiking Love and Rose valleys and staying in carved stone suites in Cappadocia.',
    highlights: [
      'Sunrise valley overlook above Göreme’s sculpted volcanic fairy chimneys',
      'Guided hike through Red and Rose valley rock-cut chapels',
      'Istanbul Bosphorus ferry crossing to Kadıköy market quarter',
      'Pottery workshop in Avanos beside the Kızılırmak river',
    ],
    inclusions: [
      '5 nights Sultanahmet boutique hotel & Göreme cave suites',
      'Return domestic flights Istanbul <-> Kayseri',
      'Bosphorus ferry & Kadıköy tasting walk',
      'Daily Turkish breakfast & Avanos pottery workshop',
    ],
    itinerary: [
      { day: 1, title: 'Istanbul Old Peninsula & Spice Bazaar', details: 'Settle into Sultanahmet, explore Eminönü spice stalls, and walk Galata Bridge at dusk.' },
      { day: 2, title: 'Bosphorus Ferry & Kadıköy Food Walk', details: 'Cross to Asia by wooden ferry for Turkish coffee, bakeries, and bookshop alleys.' },
      { day: 3, title: 'Flight to Kayseri & Göreme Cave Suites', details: 'Short morning flight to Anatolia and sunset ridge walk above Uçhisar castle.' },
      { day: 4, title: 'Dawn Ridges & Rose Valley Hike', details: 'Watch morning light fill the canyon before hiking past frescoed Byzantine caves.' },
      { day: 5, title: 'Kaymaklı Underground City & Avanos', details: 'Descend ancient subterranean shelters and try traditional kick-wheel pottery.' },
      { day: 6, title: 'Ihlara Gorge Walk & Istanbul Return', details: 'Morning river-canyon stroll before evening flight back to Istanbul.' },
    ],
  },
  {
    title: 'Serengeti & Ngorongoro Wildlife Circuit',
    destination: 'Arusha, Serengeti & Ngorongoro, Tanzania',
    category: 'Wildlife',
    region: 'Global',
    bestSeason: 'Jun – Oct, Jan – Mar',
    startingPoint: 'Kilimanjaro Airport (JRO)',
    durationDays: 7,
    maxGroupSize: 8,
    pricePerPerson: 185000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1736137391520-e4f324e2b910?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1513699227473-7ae8d4545d4e?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Acacia-studded Serengeti plains, Ngorongoro volcanic crater floor, and Tarangire baobab herds.',
    description:
      'Travel northern Tanzania in custom pop-top 4x4 Land Cruisers capped at six window seats per vehicle. Track elephant families beneath Tarangire’s ancient baobabs, spend three unhurried days on central Serengeti kopjes, and descend early onto the Ngorongoro Crater floor.',
    highlights: [
      'Guaranteed window seat in private 4x4 safari Land Cruisers',
      'Full-day Ngorongoro Crater floor game drive inside the volcanic caldera',
      'Three nights in eco-tented camps inside central Serengeti',
      'Tarangire baobab woodland elephant tracking with veteran Tanzanian guides',
    ],
    inclusions: [
      '6 nights safari lodges & Serengeti canvas camps',
      'All full-board safari meals & bush picnic lunches',
      'All Tanzania National Park & Ngorongoro conservation fees',
      'Private 4x4 Land Cruiser & Kilimanjaro airport transfers',
    ],
    itinerary: [
      { day: 1, title: 'Arrive Kilimanjaro & Arusha Coffee Lodge', details: 'Transfer to garden chalets beneath Mount Meru for safari briefing.' },
      { day: 2, title: 'Tarangire Baobabs & River Herds', details: 'Game drive through giant baobab ridges following elephant corridors.' },
      { day: 3, title: 'Rift Valley Rim to Central Serengeti', details: 'Climb past Lake Manyara and enter the boundless Seronera savanna by dusk.' },
      { day: 4, title: 'Serengeti Kopjes & Dawn Tracks', details: 'Full day following lion prides, leopards in sausage trees, and plains grazers.' },
      { day: 5, title: 'Northern Savanna Loops & Bush Supper', details: 'Track migratory herds across river crossings before lantern dinner at camp.' },
      { day: 6, title: 'Ngorongoro Crater Floor Descent', details: 'Early descent into the 260 sq km caldera to spot black rhinos and flamingos.' },
      { day: 7, title: 'Mto wa Mbu Market & Return', details: 'Morning cultural stop and transfer back to Kilimanjaro Airport.' },
    ],
  },
  {
    title: 'Marrakech Atlas & Sahara Kasbahs',
    destination: 'Marrakech, Dades & Merzouga, Morocco',
    category: 'Desert',
    region: 'Global',
    bestSeason: 'Mar – May, Sep – Nov',
    startingPoint: 'Marrakech Menara Airport (RAK)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 112000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1662009833223-75d3301290bd?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [
      'https://images.unsplash.com/photo-1750859479417-54383840d7e7?auto=format&fit=crop&w=1200&q=80',
    ],
    summary:
      'Cedar courtyard riads in Marrakech, earthen kasbahs of Aït Benhaddou, and Erg Chebbi starlight dunes.',
    description:
      'Cross the High Atlas over Tizi n’Tichka pass into Morocco’s pre-Saharan oasis valleys. Walk earthen mudbrick granaries at Aït Benhaddou, hike Todra limestone gorges, spend a night among Erg Chebbi’s apricot dunes, and return to Marrakech’s spice-scented medina.',
    highlights: [
      'Guided medina spice, brass, and courtyard riad walk in Marrakech',
      'Sunrise tour of earthen ksar Aït Benhaddou before day buses arrive',
      'Camel trek into Erg Chebbi dunes and Berber desert camp supper',
      'Mint tea and tagine cooking class inside a restored courtyard riad',
    ],
    inclusions: [
      '5 nights courtyard riads & Merzouga desert camp',
      'Daily Moroccan breakfast & 3 traditional dinners',
      'High Atlas private 4x4/minivan & licensed Moroccan guide',
      'Medina walk & tagine cooking workshop',
    ],
    itinerary: [
      { day: 1, title: 'Marrakech Medina & Riad Courtyard', details: 'Airport welcome, mint tea in your cedar riad, and evening stroll through Jemaa el-Fnaa.' },
      { day: 2, title: 'Tizi n’Tichka Pass to Aït Benhaddou', details: 'Cross High Atlas hairpin valleys to stay beside the UNESCO clay kasbah.' },
      { day: 3, title: 'Dades Gorge & Oasis Palm Groves', details: 'Follow the Road of a Thousand Kasbahs through Skoura and Todra canyon walls.' },
      { day: 4, title: 'Erg Chebbi Dunes & Desert Camp', details: 'Arrive in Merzouga for sunset ridge walk and music around the Sahara hearth.' },
      { day: 5, title: 'Return Across Draa Valley', details: 'Watch desert sunrise before scenic return through almond orchards to Marrakech.' },
      { day: 6, title: 'Bahia Palace, Souks & Departure', details: 'Morning ceramic studio visit and airport transfer.' },
    ],
  },
  {
    title: 'Amalfi Coast & Naples Kitchen Trail',
    destination: 'Naples, Ravello & Amalfi, Italy',
    category: 'Culinary',
    region: 'Global',
    bestSeason: 'Apr – Jun, Sep – Oct',
    startingPoint: 'Naples Centrale / Airport (NAP)',
    durationDays: 6,
    maxGroupSize: 10,
    pricePerPerson: 142000,
    featured: false,
    coverImageUrl:
      'https://images.unsplash.com/photo-1782053491914-a5b04adeb7b4?auto=format&fit=crop&w=1200&q=80',
    galleryUrls: [],
    summary:
      'Wood-fired Neapolitan bakeries, cliffside lemon terraces above Ravello, and coastal Sentiero walks.',
    description:
      'Taste southern Italy at an unhurried coastal pace. Start in Naples’ historic markets learning true wood-fired Margherita craft, then base yourself in quiet hilltop Ravello to hike the Path of the Gods, visit family lemon groves, and ferry between Amalfi coves.',
    highlights: [
      'Neapolitan street-food and espresso walk through Spaccanapoli',
      'Organic sfusato lemon grove tasting and limoncello cellar in Amalfi',
      'Guided coastal hike along the Path of the Gods from Bomerano to Nocelle',
      'Private Campania handmade pasta & seafood cooking class',
    ],
    inclusions: [
      '5 nights historic Naples palazzo & Ravello cliffside guesthouse',
      'Daily Italian breakfast, lemon-grove lunch & 2 culinary dinners',
      'Coastal ferry passes between Amalfi & Positano',
      'Naples transfers & local culinary guide',
    ],
    itinerary: [
      { day: 1, title: 'Naples Arrival & Spaccanapoli Walk', details: 'Check into central Naples and taste sfogliatella and wood-fired street pizza.' },
      { day: 2, title: 'Pignasecca Market & Transfer to Ravello', details: 'Morning market foraging before winding south onto terraced Amalfi cliffs.' },
      { day: 3, title: 'Lemon Groves & Amalfi Paper Mills', details: 'Descend ancient stone stairways through Valle dei Mulini to historic Amalfi.' },
      { day: 4, title: 'Path of the Gods Ridge Walk', details: 'Hike limestone balconies high above the Tyrrhenian Sea and ferry back from Positano.' },
      { day: 5, title: 'Campania Pasta Kitchen & Villa Cimbrone', details: 'Morning handmade scialatielli class and quiet afternoon gardens in Ravello.' },
      { day: 6, title: 'Cliffside Espresso & Naples Link', details: 'Morning coastal transfer back to Naples station or airport.' },
    ],
  },
];

async function ensureUser({ name, email, role }) {
  let user = await User.findOne({ email });
  if (!user) {
    const randomPassword = crypto.randomBytes(16).toString('hex');
    const passwordHash = await bcrypt.hash(randomPassword, 10);
    user = await User.create({ name, email, passwordHash, role });
  }
  return user;
}

/**
 * Seeds initial reviewer profiles, 24 curated INR tours, and traveler reviews.
 * Without --reset, preserves existing users/bookings/reviews and backfills new v2 metadata.
 */
export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Review.deleteMany({}),
      Booking.deleteMany({}),
      Tour.deleteMany({}),
      User.deleteMany({}),
      Media.deleteMany({}),
    ]);
  }

  const kajalReviewer = await ensureUser({
    name: 'Kajal Shahu',
    email: 'kajal.shahu@travelworld.in',
    role: 'user',
  });

  const rohanReviewer = await ensureUser({
    name: 'Rohan Kulkarni',
    email: 'rohan.kulkarni@travelworld.in',
    role: 'user',
  });

  const toursByTitle = new Map();
  for (const item of SEEDED_TOURS) {
    let tour = await Tour.findOne({ title: item.title });
    if (!tour) {
      tour = await Tour.create(item);
    } else {
      const backfill = {};
      if (!tour.region && item.region) backfill.region = item.region;
      if (!tour.bestSeason && item.bestSeason) backfill.bestSeason = item.bestSeason;
      if (!tour.startingPoint && item.startingPoint) {
        backfill.startingPoint = item.startingPoint;
      }
      if (
        (!tour.inclusions || tour.inclusions.length === 0) &&
        item.inclusions?.length
      ) {
        backfill.inclusions = item.inclusions;
      }
      if (
        (!tour.galleryUrls || tour.galleryUrls.length === 0) &&
        item.galleryUrls?.length
      ) {
        backfill.galleryUrls = item.galleryUrls;
      }
      if (tour.category !== item.category) backfill.category = item.category;
      if (tour.featured !== item.featured) backfill.featured = item.featured;
      if (tour.pricePerPerson !== item.pricePerPerson) {
        backfill.pricePerPerson = item.pricePerPerson;
      }

      if (Object.keys(backfill).length > 0) {
        tour = await Tour.findByIdAndUpdate(
          tour._id,
          { $set: backfill },
          { new: true }
        );
      }
    }
    toursByTitle.set(item.title, tour);
  }

  const initialReviews = [
    {
      tourTitle: 'Ladakh High Passes & Pangong',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Pacing two days in Leh before crossing Khardung La made all the difference. Seeing Pangong turn deep cobalt at 6 a.m. felt unforgettable.',
    },
    {
      tourTitle: 'Ladakh High Passes & Pangong',
      userId: rohanReviewer._id,
      rating: 5,
      comment:
        'Our Ladakhi driver knew every quiet monastery viewpoint and the homestay dinner in Stok was the highlight of the week.',
    },
    {
      tourTitle: 'Kyoto Temples & Uji Tea Houses',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Arriving at Kiyomizu-dera just after sunrise meant having the wooden terrace almost to ourselves. The Uji matcha tasting was deeply memorable.',
    },
    {
      tourTitle: 'Goa Coast & Heritage Latitudes',
      userId: rohanReviewer._id,
      rating: 4,
      comment:
        'Loved the contrast between calm mornings on Agonda beach and cycling past old laterite mansions in Chandor.',
    },
    {
      tourTitle: 'Kerala Spice Hills & Backwaters',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Waking up to cardamom mist in Munnar and ending on a quiet Alleppey houseboat was effortlessly paced.',
    },
    {
      tourTitle: 'Swiss Alps Panoramic Rail',
      userId: rohanReviewer._id,
      rating: 5,
      comment:
        'Every Swiss rail connection ran to the minute and the hike down past Riffelsee gave clear Matterhorn reflections.',
    },
    {
      tourTitle: 'Spiti Valley & Chandratal High Road',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Waking up in Langza beneath snow peaks and pitching camp by Chandratal felt completely unhurried and deeply authentic.',
    },
    {
      tourTitle: 'Spiti Valley & Chandratal High Road',
      userId: rohanReviewer._id,
      rating: 4,
      comment:
        'Rugged mountain roads, warm homestay meals in Mudh, and crystal-clear night skies over Kunzum Pass.',
    },
    {
      tourTitle: 'Udaipur Lakes & Kumbhalgarh Heritage',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Crossing Lake Pichola before 7 a.m. and watching sunset over Kumbhalgarh’s stone walls made Rajasthan feel serene.',
    },
    {
      tourTitle: 'Coorg Coffee Estates & Kabini Wildlife',
      userId: rohanReviewer._id,
      rating: 5,
      comment:
        'Estate coffee cupping in Kodagu paired seamlessly with spotting elephant herds along the Kabini riverbanks.',
    },
    {
      tourTitle: 'Old Delhi & Amritsar Kitchen Trail',
      userId: rohanReviewer._id,
      rating: 4,
      comment:
        'Starting at 6 a.m. in Chandni Chowk and ending with crisp Amritsari kulchas was a masterclass in regional flavors.',
    },
    {
      tourTitle: 'Serengeti & Ngorongoro Wildlife Circuit',
      userId: kajalReviewer._id,
      rating: 5,
      comment:
        'Having a guaranteed window seat in the Land Cruiser and descending into Ngorongoro at dawn was extraordinary.',
    },
  ];

  const touchedTourIds = new Set();
  for (const entry of initialReviews) {
    const tour = toursByTitle.get(entry.tourTitle);
    if (!tour) continue;

    const existing = await Review.findOne({
      tour: tour._id,
      user: entry.userId,
    });
    if (!existing) {
      await Review.create({
        tour: tour._id,
        user: entry.userId,
        rating: entry.rating,
        comment: entry.comment,
      });
    }
    touchedTourIds.add(String(tour._id));
  }

  for (const tourId of touchedTourIds) {
    await recalculateTourRating(tourId);
  }

  const totalTours = await Tour.countDocuments();
  return {
    toursCount: totalTours,
    reviewers: [kajalReviewer.email, rohanReviewer.email],
  };
}

/**
 * Automatically seeds on server boot when AUTO_SEED !== 'false' and tours are empty.
 */
export async function autoSeedIfEmpty() {
  if (process.env.AUTO_SEED === 'false') {
    return false;
  }

  try {
    const count = await Tour.countDocuments();
    if (count === 0) {
      console.log('[Seed] Empty catalog detected — running initial auto-seed...');
      const result = await seedDatabase({ reset: false });
      console.log(`[Seed] Seeded ${result.toursCount} tours and initial reviews.`);
      return true;
    }
    return false;
  } catch (err) {
    console.error(`[Seed] Auto-seed error: ${err.message}`);
    return false;
  }
}

const isCliRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isCliRun) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
  const reset = process.argv.includes('--reset');

  (async () => {
    const connected = await connectDB();
    if (!connected) {
      process.exitCode = 1;
      return;
    }

    try {
      const result = await seedDatabase({ reset });
      console.log(
        `[Seed] Complete (reset=${reset}): ${result.toursCount} tours ready.`
      );
    } finally {
      await mongoose.disconnect();
    }
  })();
}
