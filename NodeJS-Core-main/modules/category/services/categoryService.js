const { Category, CategoryTranslation } = require("models");

function buildTranslationInclude(lang) {
  const include = {
    model: CategoryTranslation,
    as: "translations",
    required: false,
  };
  if (lang && lang !== "all") {
    include.where = { language_code: lang };
  }
  return include;
}

const categoryService = {
  list: async (lang = null) => {
    const categories = await Category.findAll({
      where: { is_active: true },
      include: [buildTranslationInclude(lang)],
      order: [["display_order", "ASC"]],
    });
    return categories;
  },

  getById: async (id, lang = null) => {
    const category = await Category.findByPk(id, {
      include: [buildTranslationInclude(lang)],
    });
    return category;
  },

  create: async (data) => {
    const category = await Category.create({
      slug: data.slug,
      parent_id: data.parent_id || null,
      display_order: data.display_order || 0,
      is_active: data.is_active !== undefined ? data.is_active : true,
    });

    if (Array.isArray(data.translations)) {
      for (const t of data.translations) {
        if (t.name && t.name.trim()) {
          await CategoryTranslation.create({
            category_id: category.id,
            language_code: t.language_code || "vi",
            name: t.name.trim(),
            description: t.description || "",
          });
        }
      }
    } else if (data.name) {
      await CategoryTranslation.create({
        category_id: category.id,
        language_code: data.language_code || "vi",
        name: data.name,
        description: data.description || "",
      });
    }

    return categoryService.getById(category.id, null);
  },

  update: async (id, data) => {
    const category = await Category.findByPk(id);
    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      throw error;
    }

    await category.update(data);
    if (Array.isArray(data.translations)) {
      for (const t of data.translations) {
        if (t.name !== undefined && t.name.trim()) {
          const [translation] = await CategoryTranslation.findOrCreate({
            where: { category_id: id, language_code: t.language_code || "vi" },
            defaults: { name: t.name.trim(), description: t.description || "" },
          });
          if (translation) {
            await translation.update({
              name: t.name.trim(),
              description: t.description !== undefined ? t.description : translation.description,
            });
          }
        }
      }
    } else if (data.name) {
      const [translation] = await CategoryTranslation.findOrCreate({
        where: { category_id: id, language_code: data.language_code || "vi" },
        defaults: { name: data.name, description: data.description || "" },
      });
      if (translation) {
        await translation.update({
          name: data.name,
          description: data.description !== undefined ? data.description : translation.description,
        });
      }
    }

    return categoryService.getById(id, null);
  },

  delete: async (id) => {
    const category = await Category.findByPk(id);
    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      throw error;
    }
    await CategoryTranslation.destroy({ where: { category_id: id } });
    await category.destroy();
    return true;
  },
};

module.exports = categoryService;
