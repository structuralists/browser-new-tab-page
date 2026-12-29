// Shown when there is no Unsplash key, or Unsplash can't be reached. These load straight from Unsplash's
// image server, which needs no key.
// Entries with a name are credited to the photographer; the rest to Unsplash.
const photo = (id, color = null, name = null, user = null, page = null) => ({
  raw: `https://images.unsplash.com/photo-${id}`,
  color,
  name,
  nameUrl: user && `https://unsplash.com/@${user}`,
  photoUrl: page && `https://unsplash.com/photos/${page}`,
});

export const STARTER_PHOTOS = [
  photo("1469474968028-56623f02e42e", "#8c8c73", "Urban Vintage", "urban_vintage", "78A265wPiO4"),
  photo("1519681393784-d120267933ba", "#0c2659", "Benjamin Voros", "vorosbenisop", "phIFdC6lA4E"),
  photo("1444080748397-f442aa95c3e5", "#0c2640", "Ryan Hutton", "ryan_hutton_", "Jztmx9yqjBw"),
  photo("1505699261378-c372af38134c", "#402659", "Wade Meng", "wademm3", "LgCj9qcrfhI"),
  photo("1506744038136-46273834b3fb"),
  photo("1470071459604-3b5ec3a7fe05"),
  photo("1441974231531-c6227db76b6e"),
  photo("1501785888041-af3ef285b470"),
  photo("1464822759023-fed622ff2c3b"),
  photo("1500530855697-b586d89ba3ee"),
  photo("1472214103451-9374bd1c798e"),
  photo("1433086966358-54859d0ed716"),
  photo("1426604966848-d7adac402bff"),
  photo("1475924156734-496f6cac6ec1"),
  photo("1507525428034-b723cf961d3e"),
  photo("1493246507139-91e8fad9978e"),
  photo("1454496522488-7a8e488e8606"),
  photo("1447752875215-b2761acb3c5d"),
];
