import axios from 'axios';
import { API_BASE_URL } from './config';
import { authority } from '../auth/oidc';

// Gestion des comptes depuis l'admin.
// - Gestes sur les comptes, rôles et journal : serveur d'identité (il détient les comptes et les mots de passe),
//   sous /identity-api/admin (jeton d'accès de l'admin, droits relus en base à chaque appel).
// - Droits de la personne connectée, liste des comptes et fiches client : Api (/api/admin/...).
const ids = `${authority}/identity-api/admin`;
const api = `${API_BASE_URL}/api/admin`;
const enc = encodeURIComponent;

// Droits de la personne connectée : { userId, email, isSuperAdmin, role: { id, name, systemKey }, permissions: [] }.
export const getMyAccess = () => axios.get(`${api}/access/me`);
// Vide les caches de droits et de bannis de l'Api (après un rôle changé, un bannissement, une levée).
export const refreshAccessCache = () => axios.post(`${api}/access/refresh`);
// Fiche client mise en accord avec le compte (création, nom recopié, effacement après suppression).
export const syncCustomer = (userId, names = false) =>
  axios.post(`${api}/users/${enc(userId)}/sync`, null, { params: { names: names || undefined } });

// Comptes (serveur d'identité)
export const getAccount = (userId) => axios.get(`${ids}/users/${enc(userId)}`);
// data : { email, firstName, lastName, password?, roleId? }
export const createAccount = (data) => axios.post(`${ids}/users`, data);
// data : { email, firstName, lastName }
export const updateAccount = (userId, data) => axios.put(`${ids}/users/${enc(userId)}`, data);
export const setAccountPassword = (userId, password, confirm) =>
  axios.post(`${ids}/users/${enc(userId)}/password`, { password, confirm });
export const setAccountRole = (userId, roleId) => axios.put(`${ids}/users/${enc(userId)}/role`, { roleId });
// until : date ISO de fin, ou null pour un bannissement définitif.
export const banAccount = (userId, reason, until) => axios.post(`${ids}/users/${enc(userId)}/ban`, { reason, until });
export const unbanAccount = (userId) => axios.post(`${ids}/users/${enc(userId)}/unban`);
export const unlockAccount = (userId) => axios.post(`${ids}/users/${enc(userId)}/unlock`);
export const deleteAccount = (userId) => axios.delete(`${ids}/users/${enc(userId)}`);

// Rôles (super-admin) : { roles: [...], permissions: [catalogue] }
export const getRoles = () => axios.get(`${ids}/roles`);
// data : { name, description, permissions: [] }
export const createRole = (data) => axios.post(`${ids}/roles`, data);
export const updateRole = (id, data) => axios.put(`${ids}/roles/${id}`, data);
export const deleteRole = (id) => axios.delete(`${ids}/roles/${id}`);

// Journal d'audit : params { userId?, action?, page, pageSize } (sans userId : super-admin uniquement).
export const getAudit = (params) => axios.get(`${ids}/audit`, { params });
