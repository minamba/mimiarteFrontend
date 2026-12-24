import axios from 'axios';
import { API_BASE_URL } from './config';

// Admin · Réseaux · planning automatique (SocialPlanningMirrorController.cs), droit « reseaux », lecture seule.
// { synced, sourceSha256, generatedAtUtc, receivedAtUtc, items: [{ id, scheduledAtParis, kind, title, reference,
//   channels: [{ network, state, detail, mediaId, link, story: { state, detail } }] }] }
export const getPlanningMirror = () => axios.get(`${API_BASE_URL}/api/admin/social/planning-mirror`);
