"""
Give the Volume 15 articles back their original IDs (1-12).

The DOIs 10.62272/JS.V15A01 ... V15A12 are registered at Crossref against
/api/journals/articles/1/pdf/ ... /12/pdf/. After a re-import, Volume 15 ended up
on IDs 255-266 and other issues took 1-12, so every one of those DOIs opened the
wrong paper. Articles now holding 1-12 get new, unused IDs.

It only runs when the data is exactly in that broken state; on any other
database (fresh, local, already fixed) it does nothing.
"""

from django.db import migrations, transaction

VOLUME_15_JOURNAL = 25
OLD_IDS = range(255, 267)  # Volume 15, article order 1..12
DOI_IDS = range(1, 13)


def _is_broken(articles):
    found = articles.filter(pk__in=OLD_IDS, journal_id=VOLUME_15_JOURNAL)
    rows = dict(found.values_list('pk', 'order_in_journal'))
    return rows == {old: new for old, new in zip(OLD_IDS, DOI_IDS)}


def _reset_auto_increment(schema_editor, articles):
    # MariaDB/MySQL does not advance the counter when an ID is changed by UPDATE.
    if schema_editor.connection.vendor != 'mysql':
        return
    highest = articles.order_by('-pk').values_list('pk', flat=True).first() or 0
    table = schema_editor.quote_name(articles.model._meta.db_table)
    schema_editor.execute(f'ALTER TABLE {table} AUTO_INCREMENT = {int(highest) + 1}')


def restore(apps, schema_editor):
    db = schema_editor.connection.alias
    articles = apps.get_model('journal', 'JournalArticle').objects.using(db)
    if not _is_broken(articles):
        print('\n  Volume 15 article IDs: nothing to change.')
        return

    with transaction.atomic(using=db):
        next_id = articles.order_by('-pk').values_list('pk', flat=True).first() + 1
        occupying = list(articles.filter(pk__in=DOI_IDS).order_by('pk').values_list('pk', flat=True))
        for current in occupying:
            articles.filter(pk=current).update(id=next_id)
            print(f'\n  article {current} -> {next_id}', end='')
            next_id += 1
        for old, new in zip(OLD_IDS, DOI_IDS):
            articles.filter(pk=old).update(id=new)
            print(f'\n  article {old} -> {new}', end='')

    _reset_auto_increment(schema_editor, articles)


class Migration(migrations.Migration):
    atomic = False  # ALTER TABLE commits implicitly on MariaDB

    dependencies = [('journal', '0004_journalarticle')]

    operations = [migrations.RunPython(restore, migrations.RunPython.noop)]
